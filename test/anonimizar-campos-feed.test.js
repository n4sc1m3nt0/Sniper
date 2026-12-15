const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { anonimizarPasta } = require('../src/anonimizar');

// R70: nos feeds reais de 2026-11-26 (1152 eventos, 10 UCs) estes campos vêm todos vazios ou a 0:
// listaDocentesAula, listaPessoas, siglasDocentes, numAluno e matrId. Não se sabe que forma têm
// quando trazem dados (D11: falhar fechado), por isso o anonimizador recusa em vez de os copiar.

const REAL = path.join(__dirname, 'fixtures', 'real');
const NOME = 'João Miguel Ferreira';
const NUMERO = '2021123456';
const SEGREDO = 'Zacarias Quintela';

// As fixtures reais já têm «Docente N»: troca-se por um nome com a forma do site, como nos outros testes.
const PRIMEIROS = ['Aurora', 'Baltasar', 'Cecília', 'Duarte', 'Estela'];
const APELIDOS = ['Valadares', 'Montenegro', 'Pestana', 'Brandão', 'Seabra', 'Leitão', 'Sarmento'];
const nomeFalso = (/** @type {number} */ n) => `${PRIMEIROS[n % PRIMEIROS.length]} ${APELIDOS[n % APELIDOS.length]}`;

/** Uma pasta de origem com o feed real da UC 01, depois de `alterar` mexer no primeiro evento. */
function origemComFeed(alterar = (_evento) => {}) {
    const origem = fs.mkdtempSync(path.join(os.tmpdir(), 'anon-campos-orig-'));
    const saida = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'anon-campos-saida-')), 'real');
    const bruto = fs.readFileSync(path.join(REAL, '01-analise-matematica-i-feed.json'), 'utf8')
        .replace(/Docente (\d+)/g, (_, n) => nomeFalso(Number(n)));
    const feed = JSON.parse(bruto);
    alterar(feed[0]);
    fs.writeFileSync(path.join(origem, 'uc01-feed.json'), JSON.stringify(feed, null, 2));
    return { origem, saida };
}

/** @param {() => unknown} fn */
function recusa(fn) {
    let mensagem = '';
    assert.throws(fn, e => { mensagem = /** @type {Error} */ (e).message; return /Anonimização recusada/.test(mensagem); });
    return mensagem;
}

test('feed real como está (campos vazios ou a 0): anonimiza e escreve', () => {
    const { origem, saida } = origemComFeed();
    const r = anonimizarPasta({ pasta: origem, saida, nome: NOME, numero: NUMERO });
    assert.deepEqual(r.escritos, ['uc01-feed.json']);
    assert.ok(fs.existsSync(path.join(saida, 'uc01-feed.json')));
});

test('listaDocentesAula preenchida: recusa, nada é escrito e a mensagem não traz o valor', () => {
    const { origem, saida } = origemComFeed(e => { e.listaDocentesAula = [{ nome: SEGREDO }]; });
    const mensagem = recusa(() => anonimizarPasta({ pasta: origem, saida, nome: NOME, numero: NUMERO }));
    assert.match(mensagem, /uc01-feed\.json/);
    assert.match(mensagem, /listaDocentesAula/);
    assert.ok(!mensagem.includes('Quintela'), 'a mensagem não pode trazer o valor');
    assert.ok(!fs.existsSync(saida), 'não devia ter escrito nada');
});

test('listaPessoas e siglasDocentes preenchidas: recusa e diz quais', () => {
    const { origem, saida: aleatoria } = origemComFeed(e => { e.listaPessoas = [SEGREDO]; e.siglasDocentes = ['ZQ']; });
    // R488: a pasta temporária tem 6 caracteres sorteados que às vezes traziam «ZQ»; aqui traz sempre, e a mensagem confere-se sem o caminho.
    const saida = path.join(path.dirname(aleatoria), 'saida-ZQ-Quintela', 'real');
    const mensagem = recusa(() => anonimizarPasta({ pasta: origem, saida, nome: NOME, numero: NUMERO }));
    assert.match(mensagem, /listaPessoas/);
    assert.match(mensagem, /siglasDocentes/);
    const semCaminho = mensagem.split(saida).join('');
    assert.ok(!semCaminho.includes('Quintela') && !semCaminho.includes('ZQ'));
});

test('numAluno e matrId diferentes de 0: recusa e não imprime o valor', () => {
    const { origem, saida } = origemComFeed(e => { e.numAluno = 1234567; e.matrId = 7654321; });
    const mensagem = recusa(() => anonimizarPasta({ pasta: origem, saida, nome: NOME, numero: NUMERO }));
    assert.match(mensagem, /numAluno/);
    assert.match(mensagem, /matrId/);
    assert.ok(!mensagem.includes('1234567') && !mensagem.includes('7654321'));
    assert.ok(!fs.existsSync(saida));
});

test('os valores «vazios» de cada tipo (0, [], null, texto vazio, false) não travam', () => {
    const { origem, saida } = origemComFeed(e => {
        e.listaDocentesAula = []; e.listaPessoas = null; e.siglasDocentes = []; e.numAluno = 0; e.matrId = '';
    });
    assert.doesNotThrow(() => anonimizarPasta({ pasta: origem, saida, nome: NOME, numero: NUMERO }));
});
