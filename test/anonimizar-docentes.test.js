const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { anonimizarTexto, procurarResiduos, anonimizarPasta, descobrirDocentes } = require('../src/anonimizar');

// Nomes inventados. As fixtures reais já têm «Docente N»: trocamo-lo por um nome com a
// mesma forma que o site real tem, para provar que a descoberta acha todos.
const PRIMEIROS = ['Aurora', 'Baltasar', 'Cecília', 'Duarte', 'Estela', 'Fausto', 'Graciana', 'Heitor', 'Ivone', 'Jaime', 'Leopoldina', 'Mateus', 'Noémia', 'Olegário', 'Palmira', 'Querubim', 'Rosalina', 'Silvano', 'Teodora', 'Ulisses', 'Venância', 'Xavier', 'Zulmira', 'Adélio', 'Bernarda'];
const APELIDOS = ['Quintela', 'Valadares', 'Montenegro', 'Pestana', 'Brandão', 'Seabra', 'Leitão', 'Carvalhido', 'Bettencourt', 'Sarmento', 'Figueirinha', 'Mourisco', 'Vilarinho', 'Cordeiro', 'Taveira', 'Rebelo', 'Cantanhede', 'Lacerda', 'Pimenteira', 'Abrantes', 'Soutelo', 'Varela', 'Nogueirão', 'Tomaz', 'Peixoto'];
const nomeFalso = n => `${PRIMEIROS[n % PRIMEIROS.length]} ${APELIDOS[(n * 7) % APELIDOS.length]}`;

const REAL = path.join(__dirname, 'fixtures', 'real');
const UC03 = '03-introducao-a-programacao-e-resolucao-de-problemas';

function comNomesFalsos(ficheiro) {
    const usados = new Set();
    const texto = fs.readFileSync(path.join(REAL, ficheiro), 'utf8').replace(/Docente (\d+)/g, (_, n) => {
        usados.add(nomeFalso(Number(n)));
        return nomeFalso(Number(n));
    });
    return { texto, esperados: [...usados].sort() };
}

const ordenados = lista => [...lista].sort();

test('HTML real da UC 03: acha todos os docentes da coluna «Docente(s)» e o responsável', () => {
    const { texto, esperados } = comNomesFalsos(`${UC03}.html`);
    assert.ok(esperados.length >= 8, 'a fixture devia ter vários docentes');
    assert.deepEqual(ordenados(descobrirDocentes(texto, 'html')), esperados);
});

test('feed real da UC 03: acha todos os docentes, também os separados por « e »', () => {
    const { texto, esperados } = comNomesFalsos(`${UC03}-feed.json`);
    assert.ok(/Docente\(s\):<\/b> [^<"]+ e /.test(texto), 'a fixture devia ter um evento com dois docentes');
    assert.deepEqual(ordenados(descobrirDocentes(texto, 'json')), esperados);
});

test('a coluna «Docente(s)» separa por <br> e ignora outras colunas e outras tabelas', () => {
    const html = `<table><thead><tr><th>Turma</th><th>Docente(s)</th><th>Vagas</th></tr></thead>
<tbody><tr><td>TP1</td><td>Ana Sofia Costa<br>Rui&nbsp;Pedro Alves</td><td>3</td></tr></tbody></table>
<table><thead><tr><th>Sala</th><th>Dia</th></tr></thead><tbody><tr><td>C5.4</td><td>Segunda</td></tr></tbody></table>`;
    assert.deepEqual(descobrirDocentes(html, 'html'), ['Ana Sofia Costa', 'Rui Pedro Alves']);
});

test('tabela dentro de outra tabela (como nas páginas reais) também é lida', () => {
    const html = `<table><tr><td><table><thead><tr><th>Turma</th><th>Docente(s)</th></tr></thead>
<tbody><tr><td>PL1</td><td>Ana Sofia Costa</td></tr></tbody></table></td></tr></table>`;
    assert.deepEqual(descobrirDocentes(html, 'html'), ['Ana Sofia Costa']);
});

test('tabela dentro de uma linha que já tem outra célula: a coluna conta-se na tabela de dentro', () => {
    const html = `<table><tr><td>Etiqueta</td><td><table><thead><tr><th>Turma</th><th>Docente(s)</th><th>Estado</th></tr></thead>
<tbody><tr><td>PL1</td><td>Ana Sofia Costa</td><td>Sem vagas</td></tr></tbody></table></td></tr></table>`;
    assert.deepEqual(descobrirDocentes(html, 'html'), ['Ana Sofia Costa']);
});

test('feed: JSON com nomes acentuados escritos como \\uXXXX também se descobre', () => {
    const feed = JSON.stringify([{ text: '<b>Docente(s):</b> João Sérgio Ramos e Inês Cláudia Leal' }]).replace(/ã/g, '\\u00e3');
    assert.deepEqual(descobrirDocentes(feed, 'json'), ['João Sérgio Ramos', 'Inês Cláudia Leal']);
});

test('sem docentes, devolve lista vazia e não rebenta com JSON ou HTML estranho', () => {
    assert.deepEqual(descobrirDocentes('<html></html>', 'html'), []);
    assert.deepEqual(descobrirDocentes('[]', 'json'), []);
    assert.deepEqual(descobrirDocentes('isto nem é json', 'json'), []);
});

test('verificação final compara palavras inteiras: «Alves» não dispara em «Gonçalves»', () => {
    const opcoes = { nome: 'João Miguel Ferreira', numero: '2021123456', docentes: ['Rui Pedro Alves'] };
    assert.deepEqual(procurarResiduos('<td>Marta Gonçalves</td>', opcoes), []);
    assert.deepEqual(procurarResiduos('<td>Marta Ferreirinha</td>', opcoes), []);
    assert.deepEqual(procurarResiduos('<td>Alves, Rui</td>', opcoes).map(r => r.tipo), ['docente']);
    assert.deepEqual(procurarResiduos('<td>FERREIRA</td>', opcoes).map(r => r.tipo), ['nome']);
});

test('nome completo e nome mais curto do mesmo docente: não sobra o apelido', () => {
    const texto = '<td>Ana Costa Silva</td><td>Ana Costa</td>';
    const out = anonimizarTexto(texto, { nome: 'João Miguel Ferreira', numero: '2021123456', docentes: ['Ana Costa', 'Ana Costa Silva'] });
    assert.ok(!/silva|costa/i.test(out), out);
    assert.match(out, /Docente 2/);
    assert.match(out, /Docente 1/);
});

test('anonimizarPasta sem --docente: descobre sozinho e não sobra nenhum nome', () => {
    const origem = fs.mkdtempSync(path.join(os.tmpdir(), 'anon-orig-'));
    const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'anon-saida-'));
    const html = fs.readFileSync(path.join(REAL, `${UC03}.html`), 'utf8').replace(/Docente (\d+)/g, (_, n) => nomeFalso(Number(n)));
    const feed = fs.readFileSync(path.join(REAL, `${UC03}-feed.json`), 'utf8').replace(/Docente (\d+)/g, (_, n) => nomeFalso(Number(n)));
    fs.writeFileSync(path.join(origem, 'uc03.html'), html);
    fs.writeFileSync(path.join(origem, 'uc03-feed.json'), feed);

    const r = anonimizarPasta({ pasta: origem, saida, nome: 'João Miguel Ferreira', numero: '2021123456' });
    assert.ok(r.docentes.length >= 8);
    for (const f of ['uc03.html', 'uc03-feed.json']) {
        const out = fs.readFileSync(path.join(saida, f), 'utf8');
        for (const apelido of APELIDOS) assert.ok(!out.includes(apelido), `${f} ainda tem ${apelido}`);
        assert.match(out, /Docente \d+/);
    }
    JSON.parse(fs.readFileSync(path.join(saida, 'uc03-feed.json'), 'utf8'));
});

test('um --docente dado à mão continua a valer e não se duplica com o descoberto', () => {
    const origem = fs.mkdtempSync(path.join(os.tmpdir(), 'anon-orig-'));
    const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'anon-saida-'));
    fs.writeFileSync(path.join(origem, 'a.html'), '<table><thead><tr><th>Docente(s)</th></tr></thead><tbody><tr><td>Ana Sofia Costa</td></tr></tbody></table><p>Tutor: Zé Manel Pinto</p>');
    const r = anonimizarPasta({ pasta: origem, saida, nome: 'João Miguel Ferreira', numero: '2021123456', docentes: ['ana sofia costa', 'Zé Manel Pinto'] });
    assert.deepEqual(r.docentes, ['ana sofia costa', 'Zé Manel Pinto']);
    const out = fs.readFileSync(path.join(saida, 'a.html'), 'utf8');
    assert.ok(!/Costa|Pinto/.test(out));
});
