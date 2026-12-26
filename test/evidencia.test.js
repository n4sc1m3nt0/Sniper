'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { criarEvidenciaGravacao } = require('../src/evidencia');

test('evidência de gravação guarda HTML e screenshot antes/depois, resposta HTTP e mensagens', async () => {
    const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'evidencia-gravacao-'));
    const page = /** @type {any} */ (new EventEmitter());
    let html = '<main>antes</main>';
    page.content = async () => html;
    page.screenshot = async ({ path: ficheiro }) => fs.writeFileSync(ficheiro, `PNG-${html}`);
    page.url = () => 'https://mock.local/nonio/lista.do?token=privado';
    try {
        const evidencia = criarEvidenciaGravacao(page, {
            uc: 'UC de teste', turmas: ['TP1'], diretorio
        });
        await evidencia.antes({ estadoHttp: 200, urlFinal: 'https://mock.local/nonio/uc.do?id=private', mensagens: ['Página aberta'] });
        html = '<main>depois</main>';
        page.emit('response', {
            request: () => ({ method: () => 'POST', url: () => 'https://mock.local/nonio/gravar.do?id=12345&token=privado' }),
            status: () => 302
        });
        const registo = await evidencia.depois({ mensagens: ['Inscrição aceite'] });

        assert.equal(fs.readFileSync(path.join(diretorio, String(registo.antes.html)), 'utf8'), '<main>antes</main>');
        assert.equal(fs.readFileSync(path.join(diretorio, String(registo.depois.html)), 'utf8'), '<main>depois</main>');
        assert.match(fs.readFileSync(path.join(diretorio, String(registo.antes.screenshot)), 'utf8'), /PNG-<main>antes/);
        assert.match(fs.readFileSync(path.join(diretorio, String(registo.depois.screenshot)), 'utf8'), /PNG-<main>depois/);
        assert.equal(/** @type {any} */ (registo.resposta).status, 302);
        assert.equal(/** @type {any} */ (registo.resposta).caminho, '/nonio/gravar.do');
        assert.equal(registo.antes.estadoHttp, 200);
        assert.equal(registo.antes.urlFinal, 'https://mock.local/nonio/uc.do');
        assert.deepEqual(registo.antes.mensagens, ['Página aberta']);
        assert.equal(registo.depois.estadoHttp, null);
        assert.equal(registo.depois.urlFinal, 'https://mock.local/nonio/lista.do');
        assert.deepEqual(registo.depois.mensagens, ['Inscrição aceite']);
        assert.equal(registo.urlFinal, 'https://mock.local/nonio/lista.do');
        assert.deepEqual(registo.mensagens, ['Inscrição aceite']);
        assert.doesNotMatch(JSON.stringify(registo), /privado|12345/);
        assert.deepEqual(fs.readdirSync(diretorio).filter(f => f.endsWith('.json')).length, 1);
    } finally {
        fs.rmSync(diretorio, { recursive: true, force: true });
    }
});

test('clicarConfirmar captura a evidência antes do pedido e depois da resposta', async () => {
    process.env.DRY_RUN = 'false';
    const { clicarConfirmar } = require('../src/inscrever');
    const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'ciclo-evidencia-'));
    const page = /** @type {any} */ (new EventEmitter());
    let html = '<main>antes</main>';
    page.content = async () => html;
    page.screenshot = async ({ path: ficheiro }) => fs.writeFileSync(ficheiro, html);
    page.url = () => 'https://mock.local/nonio/lista.do';
    page.waitForLoadState = async () => {};
    const ordem = [];
    const botao = {
        count: async () => 1,
        first: () => botao,
        or: () => botao,
        scrollIntoViewIfNeeded: async () => {},
        click: async () => {
            ordem.push('clique');
            html = '<main>depois</main>';
            page.emit('response', {
                request: () => ({ method: () => 'POST', url: () => 'https://mock.local/nonio/gravar.do?id=1' }),
                status: () => 302
            });
        }
    };
    page.locator = () => botao;
    page.getByRole = () => botao;
    try {
        const evidencia = criarEvidenciaGravacao(page, { uc: 'UC teste', turmas: ['TP1'], diretorio });
        const resultado = await clicarConfirmar(page, () => {}, async () => {
            ordem.push('antes');
            await evidencia.antes();
        }, async dados => {
            ordem.push('depois');
            await evidencia.depois(dados);
        });
        assert.equal(resultado, true);
        assert.deepEqual(ordem, ['antes', 'clique', 'depois']);
        const ficheiro = fs.readdirSync(diretorio).find(f => f.endsWith('.json'));
        const registo = JSON.parse(fs.readFileSync(path.join(diretorio, /** @type {string} */ (ficheiro)), 'utf8'));
        assert.equal(/** @type {any} */ (registo.resposta).status, 302);
        assert.equal(registo.urlFinal, 'https://mock.local/nonio/lista.do');
    } finally {
        fs.rmSync(diretorio, { recursive: true, force: true });
    }
});

test('N5: a pasta é 0700 e a captura de ecrã (PNG de página inteira) fica 0600, como o HTML', { skip: process.platform === 'win32' }, async () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'evidencia-modos-'));
    const diretorio = path.join(raiz, 'debug', 'evidencias-gravacao');
    const page = /** @type {any} */ (new EventEmitter());
    page.content = async () => '<main>x</main>';
    page.screenshot = async ({ path: ficheiro }) => fs.writeFileSync(ficheiro, 'PNG'); // o modo do umask, como o Playwright
    page.url = () => 'https://mock.local/nonio/lista.do';
    const umaskAntes = process.umask(0o022);
    try {
        const evidencia = criarEvidenciaGravacao(page, { uc: 'UC', turmas: ['TP1'], diretorio });
        await evidencia.antes();
        const registo = await evidencia.depois();
        assert.equal(fs.statSync(diretorio).mode & 0o077, 0, 'a pasta só do dono');
        for (const nome of [registo.antes.screenshot, registo.antes.html, registo.depois.screenshot, registo.depois.html]) {
            assert.equal(fs.statSync(path.join(diretorio, String(nome))).mode & 0o077, 0, `${nome} só do dono`);
        }
    } finally { process.umask(umaskAntes); fs.rmSync(raiz, { recursive: true, force: true }); }
});
