const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { lerArgumentos, anonimizarTexto, procurarResiduos, anonimizarPasta } = require('../src/anonimizar');

// Dados inventados: nada disto é um aluno real.
const NOME = 'João Miguel Ferreira';
const NUMERO = '2021123456';
const OPCOES = { nome: NOME, numero: NUMERO, docentes: ['Ana Sofia Costa', 'Rui Pedro Alves'] };

const HTML = `<html><body>
<span class="aluno">JOAO  MIGUEL FERREIRA</span> (${NUMERO})
<img src="https://inforestudante.uc.pt/foto.do?args=SEGREDO123&amp;x=1">
<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==">
<a href="inscrever.do?method=ver&args=OUTROSEGREDO&id=77">Ver</a>
<input type="checkbox" name="inscrever" value="4455">
<td>Ana Sofia Costa</td><td>Rui&nbsp;Pedro Alves</td><td>ana sofia costa</td>
</body></html>`;

function pastaTemp() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'anon-'));
}

test('substitui nome (sem acentos, maiúsculas, espaços a mais), número, fotos e args', () => {
    const out = anonimizarTexto(HTML, OPCOES);
    assert.ok(!/ferreira|miguel/i.test(out));
    assert.ok(!out.includes(NUMERO));
    assert.ok(!out.includes('SEGREDO'));
    assert.ok(!out.includes('iVBORw0'));
    assert.match(out, /args=ANON/);
    assert.match(out, /Aluno/);
});

test('docentes: o mesmo nome dá sempre o mesmo marcador', () => {
    const out = anonimizarTexto(HTML, OPCOES);
    assert.equal((out.match(/Docente 1/g) || []).length, 2);
    assert.equal((out.match(/Docente 2/g) || []).length, 1);
    assert.ok(!/costa|alves/i.test(out));
});

test('ids numéricos e estrutura ficam como estão (D12)', () => {
    const out = anonimizarTexto(HTML, OPCOES);
    assert.match(out, /name="inscrever" value="4455"/);
    assert.match(out, /id=77/);
});

test('procurarResiduos: encontra nome, número, email e 10 dígitos sem imprimir o valor', () => {
    const r = procurarResiduos('linha 1\nJoao Ferreira\n2021123456\nx@y.pt\n9999999999\n0000000000', OPCOES);
    const tipos = r.map(x => x.tipo).sort();
    assert.deepEqual(tipos, ['10-digitos', 'email', 'nome', 'numero']);
    for (const x of r) {
        assert.ok(Number.isInteger(x.linha));
        assert.ok(!JSON.stringify(x).match(/Ferreira|2021123456|9999999999|x@y/));
    }
});

test('o marcador do número e timestamps de 13 dígitos não contam como resíduo', () => {
    assert.deepEqual(procurarResiduos('0000000000 e 1764000000000', OPCOES), []);
});

test('argumentos: obrigatórios, validação e docentes repetidos', () => {
    const a = lerArgumentos(['capturas/x', '--nome', NOME, '--numero', NUMERO, '--docente', 'A B', '--docente', 'C D']);
    assert.equal(a.pasta, 'capturas/x');
    assert.deepEqual(a.docentes, ['A B', 'C D']);
    assert.equal(a.saida, path.join('test', 'fixtures', 'real'));
    assert.throws(() => lerArgumentos(['--nome', NOME, '--numero', NUMERO]), /pasta/);
    // C0.6: nome e número já não são obrigatórios na linha de comandos; lêem-se das páginas (ver anonimizar-aluno.test.js).
    assert.deepEqual([lerArgumentos(['p']).nome, lerArgumentos(['p']).numero], [null, null]);
    assert.throws(() => lerArgumentos(['p', '--nome']), /--nome/);
    assert.throws(() => lerArgumentos(['p', '--nome', NOME, '--numero', 'abc']), /--numero/);
    assert.throws(() => lerArgumentos(['p', '--nome', NOME, '--numero', NUMERO, '--x']), /desconhecido/);
});

test('anonimizarPasta: escreve HTML e feed, ignora PNG e MANIFESTO, e o que sai não tem resíduos', () => {
    const origem = pastaTemp(), saida = pastaTemp();
    fs.writeFileSync(path.join(origem, 'lista.html'), HTML);
    fs.writeFileSync(path.join(origem, '01-uc-feed.json'), JSON.stringify([{ id: 4455, title: 'AM1 (T1) Ana Sofia Costa', url: 'x?args=ZZZ' }]));
    fs.writeFileSync(path.join(origem, 'lista.png'), 'PNG com dados pessoais');
    fs.writeFileSync(path.join(origem, 'MANIFESTO.json'), '{}');
    const r = anonimizarPasta({ pasta: origem, saida, ...OPCOES });
    assert.deepEqual(fs.readdirSync(saida).sort(), ['01-uc-feed.json', 'lista.html']);
    assert.deepEqual(r.ignorados.sort(), ['MANIFESTO.json', 'lista.png']);
    // verificação independente do código que escreveu: relê do disco com regex próprias
    for (const f of fs.readdirSync(saida)) {
        const t = fs.readFileSync(path.join(saida, f), 'utf8');
        assert.ok(!/ferreira|miguel|costa|2021123456|ZZZ|SEGREDO/i.test(t), f);
    }
    assert.equal(JSON.parse(fs.readFileSync(path.join(saida, '01-uc-feed.json'), 'utf8'))[0].id, 4455);
});

test('falha fechado: com um resíduo (nome em ordem «Apelido, Nome») não escreve nada e não imprime o valor', () => {
    const origem = pastaTemp(), saida = pastaTemp();
    fs.writeFileSync(path.join(origem, 'a.html'), '<p>tudo limpo</p>');
    fs.writeFileSync(path.join(origem, 'b.html'), '<p>Ferreira, Joao</p><p>mail: fulano@exemplo.pt</p>');
    assert.throws(() => anonimizarPasta({ pasta: origem, saida, nome: 'Joao Miguel Ferreira', numero: NUMERO, docentes: [] }), (/** @type {Error} */ err) => {
        assert.match(err.message, /b\.html/);
        assert.match(err.message, /nada foi escrito/);
        assert.ok(!/fulano|exemplo\.pt/.test(err.message));
        return true;
    });
    assert.deepEqual(fs.readdirSync(saida), []);
});

test('recusa pasta de saída dentro da pasta de origem ou origem sem ficheiros', () => {
    const origem = pastaTemp();
    assert.throws(() => anonimizarPasta({ pasta: origem, saida: path.join(origem, 'x'), ...OPCOES }), /dentro/);
    assert.throws(() => anonimizarPasta({ pasta: origem, saida: pastaTemp(), ...OPCOES }), /nenhum/);
});
