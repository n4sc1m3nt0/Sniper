'use strict';
// C5.4b (AN-M2 parte 1, auditoria da R369): `debug/*.html` (a página inteira, com nome e número de aluno) e `screenshots/*.png`
// saíam com a máscara do sistema (644, pastas 755). Passam a 0600 em pastas 0700, pelo ajudante da C5.4a.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { guardarHtml, guardarScreenshot } = require('../src/nucleo');
const { garantirPastaPrivada, escreverPrivado } = require('../src/escritaPrivada');

const modo = (/** @type {string} */ f) => (fs.statSync(f).mode & 0o777).toString(8);

/** Corre `fn` dentro de uma pasta temporária, com a máscara 022. @param {(pasta: string) => Promise<void> | void} fn */
async function numaPasta(fn) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-nucleo-'));
    const cwd = process.cwd();
    const mascara = process.umask(0o022);
    process.chdir(pasta);
    try { await fn(pasta); } finally {
        process.chdir(cwd);
        process.umask(mascara);
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

test('garantirPastaPrivada cria a 0700 e fecha uma pasta que já existia a 755', async () => {
    await numaPasta(pasta => {
        const nova = path.join(pasta, 'a', 'b');
        garantirPastaPrivada(nova);
        assert.equal(modo(nova), '700');
        const velha = path.join(pasta, 'velha');
        fs.mkdirSync(velha, { mode: 0o755 });
        fs.chmodSync(velha, 0o755);
        garantirPastaPrivada(velha);
        assert.equal(modo(velha), '700');
    });
});

test('escreverPrivado também escreve bytes (os PNG das capturas)', async () => {
    await numaPasta(pasta => {
        const f = path.join(pasta, 'x.png');
        const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 255, 1]);
        escreverPrivado(f, bytes);
        assert.deepEqual(fs.readFileSync(f), bytes);
        assert.equal(modo(f), '600');
    });
});

test('guardarHtml guarda o HTML de depuração a 0600 numa pasta debug a 0700', async () => {
    await numaPasta(async () => {
        const ficheiro = await guardarHtml(/** @type {any} */ ({ content: async () => '<html>pagina</html>' }), 'lista uc/1');
        assert.ok(ficheiro && ficheiro.startsWith('debug'));
        assert.equal(fs.readFileSync(ficheiro, 'utf8'), '<html>pagina</html>');
        assert.equal(modo(ficheiro), '600');
        assert.equal(modo('debug'), '700');
    });
});

test('guardarHtml fecha uma pasta debug que já existia a 755', async () => {
    await numaPasta(async () => {
        fs.mkdirSync('debug', { mode: 0o755 });
        fs.chmodSync('debug', 0o755);
        await guardarHtml(/** @type {any} */ ({ content: async () => 'x' }), 'a');
        assert.equal(modo('debug'), '700');
    });
});

test('guardarScreenshot pede os bytes ao browser SEM path (era o Playwright que escrevia a 644) e guarda a 0600', async () => {
    await numaPasta(async () => {
        /** @type {any[]} */ const pedidos = [];
        const bytes = Buffer.from([1, 2, 3, 4]);
        const page = { screenshot: async (/** @type {any} */ opcoes) => { pedidos.push(opcoes); return bytes; } };
        const ficheiro = await guardarScreenshot(/** @type {any} */ (page), 'ola');
        assert.deepEqual(pedidos, [{ fullPage: true, timeout: 2000 }]);
        assert.deepEqual(fs.readFileSync(ficheiro), bytes);
        assert.equal(modo(ficheiro), '600');
        assert.equal(modo('screenshots'), '700');
    });
});

test('guardarScreenshot não rebenta se o browser falhar (como antes) e devolve o caminho', async () => {
    await numaPasta(async () => {
        const page = { screenshot: async () => { throw new Error('browser fechado'); } };
        const ficheiro = await guardarScreenshot(/** @type {any} */ (page), 'falha');
        assert.match(ficheiro, /^screenshots[\\/]\d+-falha\.png$/);
    });
});
