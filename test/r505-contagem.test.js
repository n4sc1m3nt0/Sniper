const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R505 (pedido do dono): o Worker conta as instalações e as atualizações, no servidor, sem nada no browser. Cada contagem é um ponto
// no Analytics Engine com o que aconteceu, a versão e a origem (curl do instalador, node da CLI ou outro). Nunca o IP, o país, o
// User-Agent inteiro nem a hora ao segundo de quem pediu: só isso. Um erro a contar nunca estraga o descarregamento.
const RAIZ = path.join(__dirname, '..');
const carregar = () => import(path.join(RAIZ, 'site', 'worker.mjs'));

function ambiente({ rebenta = false } = {}) {
    /** @type {any[]} */
    const pontos = [];
    const objetos = { 'instalar.sh': '#!/usr/bin/env bash\n', 'latest.json': '{}', 'NOTAS.md': '# notas', 'sniper-v2.1.0-beta.505.zip': 'ZIP', 'sniper-v2.1.0-beta.505.zip.sig': 'SIG', 'sniper-v2.1.0-beta.505.zip.sha256': 'SHA' };
    const objeto = (/** @type {string} */ c) => ({ body: objetos[/** @type {keyof typeof objetos} */ (c)], httpEtag: '"e"', writeHttpMetadata: () => {} });
    return {
        pontos,
        RELEASES: { get: async (/** @type {string} */ c) => c in objetos ? objeto(c) : null, head: async (/** @type {string} */ c) => c in objetos ? objeto(c) : null },
        ASSETS: { fetch: async () => new Response('site') },
        CONTAGEM: { writeDataPoint: (/** @type {any} */ p) => { if (rebenta) throw new Error('sem Analytics Engine'); pontos.push(p); } }
    };
}

async function pedir(/** @type {string} */ caminho, { metodo = 'GET', ua = 'curl/8.7.1', env = ambiente() } = {}) {
    const { default: worker } = await carregar();
    const r = await worker.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, { method: metodo, headers: { 'user-agent': ua, 'cf-connecting-ip': '203.0.113.7' } }), env);
    await r.text();
    return { r, env };
}

test('505: conta o instalador, o latest.json e o zip, com o que foi, a versão, a origem e o canal (R514)', async () => {
    const casos = [
        ['/instalar.sh', 'curl/8.7.1', ['instalador', '', 'curl', 'stable']],
        ['/latest.json', 'curl/8.7.1', ['latest', '', 'curl', 'stable']],
        ['/latest.json', 'node', ['latest', '', 'node', 'stable']],
        ['/sniper-v2.1.0-beta.505.zip', 'curl/8.7.1', ['zip', '2.1.0-beta.505', 'curl', 'stable']],
        ['/sniper-v2.1.0-beta.505.zip', 'node', ['zip', '2.1.0-beta.505', 'node', 'stable']],
        ['/sniper-v2.1.0-beta.505.zip', 'Mozilla/5.0 (Macintosh)', ['zip', '2.1.0-beta.505', 'outro', 'stable']]
    ];
    for (const [caminho, ua, blobs] of casos) {
        const { env } = await pedir(/** @type {string} */ (caminho), { ua: /** @type {string} */ (ua) });
        assert.equal(env.pontos.length, 1, `${caminho} ${ua}`);
        assert.deepEqual(env.pontos[0], { blobs, indexes: [blobs[0]] }, `${caminho} ${ua}`);
    }
});

test('505: não conta o resto (assinatura, sha256, notas, HEAD, 404, páginas do site)', async () => {
    for (const caminho of ['/sniper-v2.1.0-beta.505.zip.sig', '/sniper-v2.1.0-beta.505.zip.sha256', '/NOTAS.md', '/sniper-v9.9.9.zip', '/', '/instalar']) {
        const { env } = await pedir(caminho);
        assert.deepEqual(env.pontos, [], caminho);
    }
    const { env } = await pedir('/instalar.sh', { metodo: 'HEAD' });
    assert.deepEqual(env.pontos, [], 'HEAD');
});

test('505: nada que identifique quem pediu entra na contagem', async () => {
    const { env } = await pedir('/sniper-v2.1.0-beta.505.zip', { ua: 'curl/8.7.1 (x86_64-apple-darwin24.0) rodrigo' });
    const texto = JSON.stringify(env.pontos);
    for (const proibido of ['203.0.113.7', 'darwin', 'rodrigo', 'x86_64']) assert.ok(!texto.includes(proibido), proibido);
    assert.deepEqual(Object.keys(env.pontos[0]).sort(), ['blobs', 'indexes'], 'sem doubles nem outros campos');
});

test('505: um erro a contar, ou um Worker sem a ligação, não estraga o descarregamento', async () => {
    const { r } = await pedir('/sniper-v2.1.0-beta.505.zip', { env: ambiente({ rebenta: true }) });
    assert.equal(r.status, 200);
    const semLigacao = ambiente();
    delete (/** @type {any} */ (semLigacao)).CONTAGEM;
    const { r: r2 } = await pedir('/instalar.sh', { env: semLigacao });
    assert.equal(r2.status, 200);
});

test('505: a ligação ao Analytics Engine está no wrangler.json e a página de Segurança diz o que se conta', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'site', 'wrangler.json'), 'utf8'));
    assert.deepEqual(cfg.analytics_engine_datasets, [{ binding: 'CONTAGEM', dataset: 'sniper_descarregamentos' }]);
    const seguranca = fs.readFileSync(path.join(RAIZ, 'site', 'src', 'pages', 'seguranca.astro'), 'utf8');
    assert.match(seguranca, /conta/i);
    assert.match(seguranca, /sem o teu IP/);
});
