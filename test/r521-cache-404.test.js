const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R521: um ficheiro de /a/ pedido antes de existir (logo a seguir a publicar) dava um 404 com o cabeçalho dos ficheiros com nome
// imutável (`_headers`: um ano), e a rede da Cloudflare guardava esse 404. O script da inscrição ficou assim sem a biblioteca do
// Supabase. Agora o Worker passa os pedidos de /a/ e devolve os 404 com `no-store`.
const carregar = () => import(path.join(__dirname, '..', 'site', 'worker.mjs'));
const IMUTAVEL = 'public, max-age=31536000, immutable';
const env = {
    RELEASES: { get: async () => null, head: async () => null },
    ASSETS: { fetch: async (/** @type {Request} */ r) => new URL(r.url).pathname === '/a/existe.js'
        ? new Response('ok', { headers: { 'cache-control': IMUTAVEL, 'content-type': 'text/javascript' } })
        : new Response('não há', { status: 404, headers: { 'cache-control': IMUTAVEL, 'content-type': 'text/html' } }) }
};

test('521: um 404 em /a/ não se guarda em cache; um ficheiro que existe continua imutável', async () => {
    const { default: w } = await carregar();
    const falta = await w.fetch(new Request('https://rodrigonascimento.dev/a/falta.js'), env, { waitUntil: () => {} });
    assert.equal(falta.status, 404);
    assert.equal(falta.headers.get('cache-control'), 'no-store');
    const existe = await w.fetch(new Request('https://rodrigonascimento.dev/a/existe.js'), env, { waitUntil: () => {} });
    assert.equal(existe.status, 200);
    assert.equal(existe.headers.get('cache-control'), IMUTAVEL);
    assert.equal(await existe.text(), 'ok');
});

test('521: os pedidos de /a/ passam pelo Worker', () => {
    const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'wrangler.json'), 'utf8'));
    assert.ok(config.assets.run_worker_first.includes('/a/*'));
});
