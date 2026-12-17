const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R493 (D411): o Worker de `rodrigonascimento.dev`. Os ficheiros da release (`/instalar.sh`, `/latest.json`, `/NOTAS.md` e os
// `sniper-v<versão>.zip*`) vêm do bucket R2; tudo o resto vem dos ficheiros estáticos do site (por agora, uma página provisória).
// Aqui o R2 e os ficheiros estáticos são falsos.
const RAIZ = path.join(__dirname, '..');
const carregar = () => import(path.join(RAIZ, 'site', 'worker.mjs'));

/** Um bucket R2 falso, com o que a API dos Workers dá (`get`, `head`, `writeHttpMetadata`, `httpEtag`). @param {Record<string, string>} objetos */
function r2Falso(objetos) {
    /** @type {string[]} */
    const pedidos = [];
    const objeto = (/** @type {string} */ chave) => ({
        body: objetos[chave],
        httpEtag: `"etag-${chave}"`,
        writeHttpMetadata: (/** @type {Headers} */ h) => { h.set('content-type', chave.endsWith('.json') ? 'application/json' : 'text/plain'); h.set('cache-control', 'no-cache'); }
    });
    return {
        pedidos,
        get: async (/** @type {string} */ chave) => { pedidos.push(`get ${chave}`); return chave in objetos ? objeto(chave) : null; },
        head: async (/** @type {string} */ chave) => { pedidos.push(`head ${chave}`); return chave in objetos ? objeto(chave) : null; }
    };
}

function ambiente(objetos = { 'instalar.sh': '#!/usr/bin/env bash\n', 'latest.json': '{"versao":"2.1.0"}', 'sniper-v2.1.0.zip': 'ZIP', 'sniper-v2.1.0.zip.sig': 'SIG' }) {
    /** @type {string[]} */
    const estaticos = [];
    return {
        RELEASES: r2Falso(objetos),
        ASSETS: { fetch: async (/** @type {Request} */ r) => { estaticos.push(new URL(r.url).pathname); return new Response('<h1>site</h1>', { headers: { 'content-type': 'text/html' } }); } },
        estaticos
    };
}

const pedir = async (/** @type {string} */ caminho, metodo = 'GET', env = ambiente()) => {
    const { default: worker } = await carregar();
    const r = await worker.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, { method: metodo }), env);
    return { r, env, corpo: metodo === 'HEAD' ? '' : await r.text() };
};

test('493: os ficheiros da release vêm do R2, com o tipo, a cache e o etag do objeto', async () => {
    for (const [caminho, corpo] of [['/instalar.sh', '#!/usr/bin/env bash\n'], ['/latest.json', '{"versao":"2.1.0"}'], ['/sniper-v2.1.0.zip', 'ZIP'], ['/sniper-v2.1.0.zip.sig', 'SIG']]) {
        const { r, env, corpo: c } = await pedir(caminho);
        assert.equal(r.status, 200, caminho);
        assert.equal(c, corpo, caminho);
        assert.equal(r.headers.get('cache-control'), 'no-cache');
        assert.equal(r.headers.get('etag'), `"etag-${caminho.slice(1)}"`);
        assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
        assert.deepEqual(env.estaticos, [], 'não vai aos ficheiros estáticos');
    }
});

test('493: um ficheiro da release que não existe dá 404, sem ir aos ficheiros estáticos', async () => {
    const { r, env } = await pedir('/sniper-v9.9.9.zip');
    assert.equal(r.status, 404);
    assert.deepEqual(env.estaticos, []);
});

test('493: HEAD responde sem corpo e não descarrega o objeto', async () => {
    const { r, env } = await pedir('/sniper-v2.1.0.zip', 'HEAD');
    assert.equal(r.status, 200);
    assert.equal(r.body, null);
    // R517: lê o latest.json (pequeno) para saber se há uma stable; o zip só se confere com head.
    assert.deepEqual(env.RELEASES.pedidos, ['get latest.json', 'head sniper-v2.1.0.zip']);
});

test('493: só se lê do R2 o que tem nome de ficheiro da release; o resto é do site', async () => {
    for (const caminho of ['/index.html', '/config.json', '/.env', '/sniper-v1.zip', '/x/latest.json', '/latest.json/', '/sniper-v2.1.0.zip.exe', '/..%2flatest.json']) {
        const { r, env } = await pedir(caminho);
        assert.deepEqual(env.RELEASES.pedidos, [], caminho);
        assert.deepEqual(env.estaticos.length, 1, caminho);
        assert.equal(r.status, 200, caminho);
    }
});

test('493: só GET e HEAD', async () => {
    for (const metodo of ['POST', 'PUT', 'DELETE']) {
        const { r, env } = await pedir('/latest.json', metodo);
        assert.equal(r.status, 405, metodo);
        assert.equal(r.headers.get('allow'), 'GET, HEAD');
        assert.deepEqual(env.RELEASES.pedidos, [], metodo);
    }
});

test('493: a configuração liga o Worker ao root, ao bucket e corre-o antes dos ficheiros estáticos nos caminhos da release', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'site', 'wrangler.json'), 'utf8'));
    assert.equal(cfg.main, 'worker.mjs');
    assert.deepEqual(cfg.routes, [{ pattern: 'rodrigonascimento.dev', custom_domain: true }]);
    assert.deepEqual(cfg.r2_buckets.find((/** @type {any} */ b) => b.binding === 'RELEASES'), { binding: 'RELEASES', bucket_name: 'sniper-releases' }); // R515: e o dos diagnósticos (r515-worker)
    assert.equal(cfg.assets.binding, 'ASSETS');
    for (const c of ['/instalar.sh', '/latest.json', '/NOTAS.md', '/sniper-v*']) assert.ok(cfg.assets.run_worker_first.includes(c), c);
    assert.equal(cfg.workers_dev, false, 'só o domínio do projeto');
});

test('R499: o Worker serve o site construído (dist/, com a 404), e o que o site afirma bate com o repositório', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'site', 'wrangler.json'), 'utf8'));
    assert.equal(cfg.assets.directory, 'dist');
    assert.equal(cfg.assets.not_found_handling, '404-page');
    const dados = fs.readFileSync(path.join(RAIZ, 'site', 'src', 'dados.ts'), 'utf8');
    const pem = fs.readFileSync(path.join(RAIZ, 'instalar.sh'), 'utf8').match(/CHAVE_OFICIAL='(-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----)'/)?.[1] ?? '';
    const crypto = require('node:crypto');
    assert.ok(dados.includes(pem), 'a chave pública do site é a do instalar.sh');
    assert.ok(dados.includes(crypto.createHash('sha256').update(crypto.createPublicKey(pem).export({ type: 'spki', format: 'der' })).digest('hex')), 'a impressão digital');
    const garantias = (fs.readFileSync(path.join(RAIZ, 'docs', 'GARANTIAS.md'), 'utf8').match(/^## G\d+ ·/gm) || []).length;
    assert.ok(dados.includes(`GARANTIAS = ${garantias};`), `as garantias (${garantias})`);
    assert.ok(fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8').includes(dados.match(/COMANDO = '([^']+)'/)?.[1] ?? '\u0000'), 'o comando de instalação');
});

test('493: o site/ fica fora do zip dos utilizadores (export-ignore; o git archive respeita-o)', () => {
    const { spawnSync } = require('node:child_process');
    // A pasta inteira, não só o conteúdo: com `site/**` o zip levava uma pasta `site/` vazia (visto na v493).
    const r = spawnSync('git', ['check-attr', 'export-ignore', '--', 'site', 'instalar.sh'], { cwd: RAIZ, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^site: export-ignore: set$/m);
    assert.match(r.stdout, /^instalar\.sh: export-ignore: unspecified$/m);
});
