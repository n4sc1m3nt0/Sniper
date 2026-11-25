const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { procurarResiduos, anonimizarPasta, descobrirAluno } = require('../src/anonimizar');

// Dados inventados: nada disto é um aluno real.
const NOME = 'João Miguel Ferreira';
const NUMERO = '2021123456';
const UC03 = path.join(__dirname, 'fixtures', 'real', '03-introducao-a-programacao-e-resolucao-de-problemas.html');

const PRIMEIROS = ['Aurora', 'Baltasar', 'Cecília', 'Duarte', 'Estela', 'Fausto', 'Graciana', 'Heitor', 'Ivone', 'Jaime', 'Leopoldina', 'Mateus', 'Noémia', 'Olegário', 'Palmira', 'Querubim', 'Rosalina', 'Silvano', 'Teodora', 'Ulisses', 'Venância', 'Xavier', 'Zulmira'];
const APELIDOS = ['Quintela', 'Valadares', 'Montenegro', 'Pestana', 'Brandão', 'Seabra', 'Leitão', 'Carvalhido', 'Bettencourt', 'Sarmento', 'Figueirinha', 'Mourisco', 'Vilarinho', 'Cordeiro', 'Taveira', 'Rebelo', 'Cantanhede', 'Lacerda', 'Pimenteira', 'Abrantes', 'Soutelo', 'Varela', 'Nogueirão'];

/**
 * A página real tem «Nome - número<br>» onde a fixture anonimizada tem «Aluno - 0000000000<br>»,
 * e nomes de docentes onde a fixture tem «Docente N» (trocados aqui por nomes inventados).
 */
function paginaComAluno(nome = NOME, numero = NUMERO) {
    const texto = fs.readFileSync(UC03, 'utf8').replace(/Docente (\d+)/g, (_, n) => `${PRIMEIROS[n % 23]} ${APELIDOS[(n * 7) % 23]}`);
    assert.equal(texto.split('Aluno - 0000000000<br>').length, 2, 'a fixture devia ter o cabeçalho uma vez');
    return texto.replace('Aluno - 0000000000<br>', `${nome} - ${numero}<br>`);
}

function pastas(ficheiros) {
    const origem = fs.mkdtempSync(path.join(os.tmpdir(), 'anon-orig-'));
    const saida = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'anon-saida-')), 'out');
    for (const [nome, texto] of Object.entries(ficheiros)) fs.writeFileSync(path.join(origem, nome), texto);
    return { origem, saida };
}

test('descobrirAluno lê «Nome - número» do cabeçalho da página real (UC 03)', () => {
    assert.deepEqual(descobrirAluno(paginaComAluno()), { nome: NOME, numero: NUMERO });
});

test('descobrirAluno devolve null sem cabeçalho e não confunde outras linhas com ele', () => {
    assert.equal(descobrirAluno('<html><body>Licenciatura em Engenharia Informática<br>\n</body></html>'), null);
    assert.equal(descobrirAluno('\tAno letivo - 2026<br>\n\tSala - C5.4<br>\n'), null);
    assert.equal(descobrirAluno('\tAluno - 0000000000<br>\n'), null, 'uma só palavra não chega para ser um nome');
});

test('anonimizarPasta sem --nome nem --numero: lê-os das páginas e não sobra nada', () => {
    const { origem, saida } = pastas({ 'uc03.html': paginaComAluno() });
    const r = anonimizarPasta({ pasta: origem, saida });
    assert.deepEqual(r.alunoLido, { nome: true, numero: true });
    const out = fs.readFileSync(path.join(saida, 'uc03.html'), 'utf8');
    assert.ok(!out.includes(NUMERO));
    assert.ok(!/ferreira|miguel/i.test(out));
    assert.match(out, /Aluno - 0000000000<br>/);
});

test('um --nome dado à mão vale mais do que o das páginas; o número lê-se das páginas', () => {
    const { origem, saida } = pastas({ 'uc03.html': paginaComAluno() });
    const r = anonimizarPasta({ pasta: origem, saida, nome: NOME });
    assert.deepEqual(r.alunoLido, { nome: false, numero: true });
    assert.ok(!fs.readFileSync(path.join(saida, 'uc03.html'), 'utf8').includes(NUMERO));
});

test('--nome ou --numero que não batem com os das páginas: recusa (senão o nome real ficava lá), sem imprimir valores', () => {
    const { origem, saida } = pastas({ 'uc03.html': paginaComAluno() });
    for (const dados of [{ nome: 'Rita Sofia Matos' }, { numero: '2020999888' }, { nome: 'Rita Sofia Matos', numero: '2020999888' }]) {
        let erro = '';
        assert.throws(() => anonimizarPasta({ pasta: origem, saida, ...dados }), e => { erro = /** @type {Error} */ (e).message; return /não bate/.test(erro); });
        assert.ok(!/Ferreira|Miguel|Matos|2021123456|2020999888/.test(erro), erro);
    }
    assert.ok(!fs.existsSync(saida));
    // O mesmo nome com outra grafia (sem acentos, maiúsculas, espaços a mais) bate.
    assert.doesNotThrow(() => anonimizarPasta({ pasta: origem, saida, nome: 'JOAO  miguel Ferreira', numero: NUMERO }));
});

test('sem cabeçalho e sem --nome: recusa, não escreve nada e não diz valores', () => {
    const { origem, saida } = pastas({ 'a.html': '<p>nada</p>' });
    assert.throws(() => anonimizarPasta({ pasta: origem, saida, numero: NUMERO }), /--nome/);
    assert.throws(() => anonimizarPasta({ pasta: origem, saida, nome: NOME }), /--numero/);
    assert.ok(!fs.existsSync(saida));
});

test('páginas de alunos diferentes: recusa em vez de adivinhar, sem imprimir os valores', () => {
    const { origem, saida } = pastas({ 'a.html': paginaComAluno(), 'b.html': paginaComAluno('Rita Sofia Matos', '2020999888') });
    let erro = '';
    assert.throws(() => anonimizarPasta({ pasta: origem, saida }), e => { erro = /** @type {Error} */ (e).message; return /diferentes/.test(erro); });
    assert.ok(!/Ferreira|Matos|2021123456|2020999888/.test(erro), erro);
    assert.ok(!fs.existsSync(saida));
});

test('o mesmo aluno em várias páginas (com maiúsculas ou espaços a mais) conta como um só', () => {
    const { origem, saida } = pastas({ 'a.html': paginaComAluno(), 'b.html': paginaComAluno('JOÃO  MIGUEL FERREIRA') });
    assert.deepEqual(anonimizarPasta({ pasta: origem, saida }).alunoLido, { nome: true, numero: true });
});

test('resíduo de docente diz qual docente ficou; resíduo do nome do aluno não diz o nome', () => {
    const opcoes = { nome: NOME, numero: NUMERO, docentes: ['Rui Pedro Alves', 'Ana Sofia Costa'] };
    const [d] = procurarResiduos('<td>Alves, Rui</td>', opcoes);
    assert.deepEqual({ tipo: d.tipo, quem: d.quem }, { tipo: 'docente', quem: ['Rui Pedro Alves'] });
    const [n] = procurarResiduos('<td>FERREIRA</td>', opcoes);
    assert.equal(n.tipo, 'nome');
    assert.ok(!('quem' in n));

    const { origem, saida } = pastas({ 'a.html': '<td>Alves, Rui</td><td>FERREIRA</td>' });
    let erro = '';
    assert.throws(() => anonimizarPasta({ pasta: origem, saida, nome: NOME, numero: NUMERO, docentes: opcoes.docentes }), e => { erro = /** @type {Error} */ (e).message; return true; });
    assert.match(erro, /docente «Rui Pedro Alves» \(linha 1\)/);
    assert.ok(!/João|Miguel|Ferreira/.test(erro), erro);
});
