'use strict';
// R552: o ensaio geral ensaia o que vai mesmo correr: abre o browser como a inscrição (sem imagens nem letras) e segue o mesmo ritmo (R551).
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const { arrancarMock } = require('./ajudas/mock');
const { chromiumInstalado } = require('./ajudas/browsers');
const { SEM_IMAGENS } = require('../src/navegador');
const { fonteBrowser } = require('../src/fonteBrowser');

process.env.AGENDADOR_LOCK_PATH = path.join(os.tmpdir(), `sniper-r552-${process.pid}.lock`); // o do dono não conta
const { lerConta } = require('../src/ensaio-geral-cli');

/** Lê a conta no simulador e diz como abriu o browser. @param {Record<string, string>} doMock */
async function ler(doMock) {
    const { mock, base, saida } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_UNIVERSO: '2', ...doMock } });
    const { chromium } = require('playwright');
    const lancar = chromium.launch;
    /** @type {any[]} */ const lancados = [];
    /** @type {string[]} */ const linhas = [];
    const antes = process.env.MOCK_BASE_URL;
    chromium.launch = (/** @type {any} */ o) => { lancados.push(o); return lancar.call(chromium, o); };
    process.env.MOCK_BASE_URL = base;
    try {
        const leitura = await lerConta({ MOCK_BASE_URL: base, INFORESTUDANTE_USER: 'x', INFORESTUDANTE_PASS: 'x' }, m => linhas.push(m)).catch(erro => ({ estado: 'lançou', motivo: erro.message }));
        return { leitura, lancados, linhas: linhas.join('\n'), servidor: saida() };
    } finally {
        chromium.launch = lancar;
        if (antes === undefined) delete process.env.MOCK_BASE_URL; else process.env.MOCK_BASE_URL = antes;
        mock.kill();
    }
}

test('552: o ensaio abre o browser como a inscrição e lê tudo', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip('sem o Chromium do Playwright nesta máquina'); return; }
    const r = await ler({ MOCK_CALENDARIO_MS: '20' });
    assert.deepEqual(r.lancados, [{ headless: true, args: SEM_IMAGENS }]);
    assert.equal(r.leitura.estado, 'completo', JSON.stringify(r.leitura.motivo));
    assert.doesNotMatch(r.servidor, /POST \/nonio\/gravar/);
    // R555: só os horários que o ensaio pede (um lote por UC), nenhum pedido pelas páginas
    assert.doesNotMatch(r.servidor, /calendário da página/);
});

test('552: o ensaio cumpre a pausa que o site pedir, em vez de insistir', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip('sem o Chromium do Playwright nesta máquina'); return; }
    const r = await ler({ MOCK_LIMITE_POR_SEGUNDO: '2', MOCK_RETRY_AFTER: '60' });
    assert.notEqual(r.leitura.estado, 'completo');
    assert.match(r.linhas, /demasiados pedidos \(HTTP 429\)/);
    assert.equal((r.servidor.match(/\[mock\] 429/g) ?? []).length, 1, r.servidor);
});

test('552: uma pausa pedida a meio da leitura pára-a, e não conta como falha de cada UC', async () => {
    const fonte = (/** @type {any} */ erro) => fonteBrowser(/** @type {any} */ ({}), { garantirLista: async () => { throw erro; } }).pagina(/** @type {any} */ ({ nome: 'UC A' }));
    await assert.rejects(fonte(Object.assign(new Error('o site pediu uma pausa; faltam 40 s'), { code: 'PAUSA_PEDIDA' })), { motivo: 'servico_indisponivel' });
    const outro = new Error('outra coisa');
    await assert.rejects(fonte(outro), erro => erro === outro && !('motivo' in outro));
});
