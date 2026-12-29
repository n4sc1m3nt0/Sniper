const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// R577 (D511): o Início mostra o ciclo da demonstração, desenhado pelo Ink no browser, que mede com WebAssembly. Só o Início e a página da demonstração o permitem.
const SITE = path.join(__dirname, '..', 'site');
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'";
const pedir = async (/** @type {string} */ caminho, metodo = 'GET') => {
    const { default: worker } = await import(pathToFileURL(path.join(SITE, 'worker.mjs')).href);
    const env = { RELEASES: { get: async () => null, head: async () => null }, ASSETS: { fetch: async () => new Response('<main></main>', { headers: { 'content-type': 'text/html', 'content-security-policy': CSP } }) } };
    return worker.fetch(new Request(`https://exemplo.pt${caminho}`, { method: metodo }), env);
};

test('577: o Início leva uma só política, com o WebAssembly a mais; as outras páginas ficam como estavam', async () => {
    for (const metodo of ['GET', 'HEAD']) assert.equal((await pedir('/', metodo)).headers.get('content-security-policy'), CSP.replace("'self';", "'self' 'wasm-unsafe-eval';"));
    assert.equal((await pedir('/instalar')).headers.get('content-security-policy'), CSP);
    assert.match(fs.readFileSync(path.join(SITE, 'public', '_headers'), 'utf8'), /script-src 'self';/, 'o Worker troca exatamente este texto');
});

test('577: o Início respeita o movimento reduzido, a poupança de dados e o telemóvel, e volta às imagens se algo falhar', () => {
    const script = fs.readFileSync(path.join(SITE, 'src', 'scripts', 'sessao.ts'), 'utf8');
    assert.match(script, /prefers-reduced-motion: reduce/);
    assert.match(script, /saveData/);
    assert.match(script, /max-width: 40rem/);
    assert.match(script, /correrAoVivo\(vivo\)\.catch\(comImagens\)/);
});
