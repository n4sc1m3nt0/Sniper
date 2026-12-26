const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// R475 (D399, item 1): o agendador guarda a versão com que arrancou e, em cada ponto de controlo, compara-a com o
// `version.mjs` no disco. À hora H ele lança o `inscrever.js` que está no disco: se o código mudou, as duas versões
// misturam-se. Avisa (registo, push uma vez, estado para a CLI); nunca recusa nem muda o veredicto do ponto.
const { lerVersaoNoDisco, criarVigiaDaVersao } = require('../src/versaoNoDisco');
const { criarEstadoAgendador } = require('../src/estadoAgendador');

function versaoEm(texto) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-versao-'));
    const ficheiro = path.join(pasta, 'version.mjs');
    if (texto !== null) fs.writeFileSync(ficheiro, texto);
    return ficheiro;
}

test('lerVersaoNoDisco lê o APP_VERSION do texto do version.mjs (sem import, que ficaria em cache)', () => {
    assert.equal(lerVersaoNoDisco(versaoEm('// x\n// y\nexport const APP_VERSION = "2.0.475";\n')), '2.0.475');
    assert.equal(lerVersaoNoDisco(versaoEm("export const APP_VERSION = '2.1.0-beta';")), '2.1.0-beta');
    assert.equal(lerVersaoNoDisco(versaoEm('export const OUTRA = "1";')), null);
    assert.equal(lerVersaoNoDisco(versaoEm(null)), null, 'sem ficheiro: null, nunca lança');
});

test('lerVersaoNoDisco sem argumento lê o version.mjs do projeto', () => {
    const texto = fs.readFileSync(path.join(__dirname, '..', 'version.mjs'), 'utf8');
    assert.equal(lerVersaoNoDisco(), (/APP_VERSION = "([^"]+)"/.exec(texto) || [])[1]);
});

/** @param {{ arranque?: string | null, noDisco?: (string | null)[] }} [opcoes] */
function vigia({ arranque = '2.0.475', noDisco = ['2.0.475'] } = {}) {
    const pushes = [];
    const linhas = [];
    const estados = [];
    let i = 0;
    const v = criarVigiaDaVersao({
        versaoDoArranque: arranque,
        lerVersao: () => noDisco[Math.min(i++, noDisco.length - 1)],
        avisar: async (titulo, corpo) => { pushes.push({ titulo, corpo }); },
        log: texto => linhas.push(texto),
        atualizarEstado: parcial => estados.push(parcial)
    });
    return { v, pushes, linhas, estados };
}

test('com a mesma versão no disco, nada: sem push, sem linha, sem estado', async () => {
    const { v, pushes, linhas, estados } = vigia();
    assert.equal(await v.verificar('T-60'), false);
    assert.equal(await v.verificar('T-10'), false);
    assert.deepEqual([pushes, linhas, estados], [[], [], []]);
});

test('o código no disco mudou: uma linha por ponto, um só push, e o estado leva a versão no disco', async () => {
    const { v, pushes, linhas, estados } = vigia({ noDisco: ['2.0.475', '2.0.480', '2.0.480'] });
    assert.equal(await v.verificar('T-60'), false);
    assert.equal(await v.verificar('T-10'), true);
    assert.equal(await v.verificar('T-2'), true);
    assert.equal(pushes.length, 1, 'um só push, não um por ponto');
    assert.match(pushes[0].titulo, /versão/i);
    assert.match(pushes[0].corpo, /2\.0\.475/);
    assert.match(pushes[0].corpo, /2\.0\.480/);
    assert.match(pushes[0].corpo, /arranca-o de novo/);
    assert.equal(linhas.length, 2);
    assert.match(linhas[0], /T-10/);
    assert.match(linhas[0], /2\.0\.475.*2\.0\.480/);
    assert.deepEqual(estados.at(-1), { versaoNoDisco: '2.0.480' });
});

test('sem versão legível (no arranque ou no disco) não há aviso: não se sabe, não se inventa', async () => {
    for (const caso of [{ arranque: null, noDisco: ['2.0.480'] }, { arranque: '2.0.475', noDisco: [null] }]) {
        const { v, pushes, linhas } = vigia(caso);
        assert.equal(await v.verificar('T-60'), false);
        assert.deepEqual([pushes, linhas], [[], []]);
    }
});

test('um push que falha não rebenta o ponto de controlo', async () => {
    const v = criarVigiaDaVersao({
        versaoDoArranque: '2.0.475', lerVersao: () => '2.0.480',
        avisar: async () => { throw new Error('sem rede'); }, log: () => {}, atualizarEstado: () => {}
    });
    assert.equal(await v.verificar('T-60'), true);
});

test('o estado do agendador aceita versaoApp e versaoNoDisco (lista branca)', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-versao-estado-'));
    const caminho = path.join(pasta, 'agendador.estado.json');
    const estado = criarEstadoAgendador({ caminho, agora: () => 0, pid: 1 });
    estado.atualizar({ versaoApp: '2.0.475', versaoNoDisco: '2.0.480' });
    const lido = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    assert.equal(lido.versaoApp, '2.0.475');
    assert.equal(lido.versaoNoDisco, '2.0.480');
});

test('o agendar.js arranca a vigia com a versão lida no arranque e chama-a em cada ponto', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'agendar.js'), 'utf8');
    assert.match(fonte, /const versaoDoArranque = lerVersaoNoDisco\(\)/);
    assert.match(fonte, /versaoApp: versaoDoArranque/);
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'src', 'cicloAgendado.js'), 'utf8'), /await vigiaDaVersao\.verificar\(ponto\)/);
});
