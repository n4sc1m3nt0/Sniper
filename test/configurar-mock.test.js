'use strict';

// C3.2, fatia 2: ler a conta (lista + cada página de UC) e propor a configuração.
// SÓ contra o mock (regra 1): nunca o site real, nunca «Gravar».

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');

/** @returns {Promise<number>} */
function portaLivre() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.listen(0, () => { const { port } = /** @type {import('node:net').AddressInfo} */ (srv.address()); srv.close(() => resolve(port)); });
        srv.on('error', reject);
    });
}

/** @param {number} porta */
async function esperarPeloMock(porta) {
    for (let i = 0; i < 60; i++) {
        try { await fetch(`http://localhost:${porta}/nonio/security/login.do`); return; }
        catch (_) { await new Promise(resolve => setTimeout(resolve, 50)); }
    }
    throw new Error('o mock não arrancou');
}

// Um só mock por ficheiro: o login.js lê MOCK_BASE_URL uma única vez, ao ser carregado.
/** @type {import('node:child_process').ChildProcess | undefined} */
let mock;
test.before(async () => {
    const porta = await portaLivre();
    mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], {
        env: { ...process.env, MOCK_PORT: String(porta), MOCK_DELAY_MS: '0' },
        stdio: ['ignore', 'ignore', 'ignore']
    });
    await esperarPeloMock(porta);
    process.env.MOCK_BASE_URL = `http://localhost:${porta}`;
});
test.after(() => { if (mock) mock.kill(); });

/** @param {(ctx: { page: import('playwright').Page, pasta: string, pedidos: string[] }) => Promise<void>} corpo */
async function comMock(corpo) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'configurar-'));
    let browser;
    try {
        const { loginAutomatico, irParaListaDeInscricoes } = require('../src/login');
        browser = await require('playwright').chromium.launch({ headless: true });
        const page = await browser.newPage();
        /** @type {string[]} */
        const pedidos = [];
        await page.route('**/*', rota => { pedidos.push(`${rota.request().method()} ${new URL(rota.request().url()).pathname}`); return rota.continue(); });
        await loginAutomatico(page, 'qualquer', 'qualquer');
        await irParaListaDeInscricoes(page);
        await corpo({ page, pasta, pedidos });
    } finally {
        if (browser) await browser.close();
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

test('executarConfigurar: lê a lista e cada UC do mock, propõe com os nomes exatos e só lê', { timeout: 60000 }, async t => {
    try { await require('playwright').chromium.launch().then(b => b.close()); } catch (_) { t.skip('browser indisponível'); return; }
    await comMock(async ({ page, pasta, pedidos }) => {
        const { executarConfigurar, NOME_DA_PROPOSTA } = require('../src/configurar');
        /** @type {number[]} */
        const pausas = [];
        const resultado = await executarConfigurar(page, { pasta, pausaMs: 1234, esperar: async ms => { pausas.push(ms); } });

        const nomes = resultado.config.unidadesCurriculares.map(uc => uc.nome);
        assert.deepEqual(nomes, ['Análise Matemática I', 'Estruturas Discretas', 'Introdução à Programação e Resolução de Problemas', 'Tecnologias da Informática e Computadores', 'Álgebra Linear e Geometria Analítica']);
        assert.deepEqual(resultado.avisos, []);
        assert.equal(path.basename(resultado.caminho), NOME_DA_PROPOSTA);
        assert.match(fs.readFileSync(resultado.caminho, 'utf8'), /PREENCHER/);
        assert.deepEqual(fs.readdirSync(pasta), [NOME_DA_PROPOSTA], 'só a proposta é escrita; o config.json nunca');

        // Uma pausa por UC lida, com o valor pedido (regra 5: ser gentil com o site).
        assert.deepEqual(pausas, [1234, 1234, 1234, 1234, 1234]);
        // Só leitura: nenhum POST, nenhum «gravar.do».
        assert.deepEqual(pedidos.filter(p => p.startsWith('POST') && !p.includes('login')), []);
        assert.deepEqual(pedidos.filter(p => p.includes('gravar')), []);
    });
});

test('executarConfigurar: uma UC que a lista mostra mas cuja página não abre fica nos avisos, sem rebentar', { timeout: 60000 }, async t => {
    try { await require('playwright').chromium.launch().then(b => b.close()); } catch (_) { t.skip('browser indisponível'); return; }
    await comMock(async ({ page, pasta }) => {
        const { executarConfigurar } = require('../src/configurar');
        const { entrarNaPaginaDaUC } = require('../src/nucleo');
        const resultado = await executarConfigurar(page, { pasta, pausaMs: 0, esperar: async () => {}, entrar: async (pagina, uc, log) => uc.nome !== 'Estruturas Discretas' && entrarNaPaginaDaUC(pagina, uc, log) });
        assert.ok(resultado.avisos.some((/** @type {string} */ a) => a.includes('Estruturas Discretas') && a.includes('página não lida')));
        assert.equal(resultado.config.unidadesCurriculares.length, 4);
    });
});
