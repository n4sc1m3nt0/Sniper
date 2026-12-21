const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R517 (D427, o dono: «Enquanto não houver uma versão stable, não há instalação pública.»): a raiz do site só distribui versões
// stable. Sem uma, o /latest.json e as notas dão 404, o /instalar.sh só explica e sai com erro, e os zips beta da raiz não saem. As
// páginas com a instalação trocam sozinhas: com uma stable, o comando; sem ela, a inscrição dos beta testers. Os canais dos testers
// não mudam.
const RAIZ = path.join(__dirname, '..');
const carregar = () => import(path.join(RAIZ, 'site', 'worker.mjs'));
const PAGINA = '<main><!--se-stable--><pre>curl … | bash</pre><!--/se-stable--><!--sem-stable--><a href="/testers">Inscrever-me</a><!--/sem-stable--></main>';

function ambiente(/** @type {Record<string, string>} */ objetos) {
    /** @type {string[]} */
    const estaticos = [];
    const objeto = (/** @type {string} */ k) => ({ body: objetos[k], text: async () => objetos[k], httpEtag: '"e"', writeHttpMetadata: (/** @type {Headers} */ h) => h.set('cache-control', 'no-cache') });
    return {
        estaticos,
        RELEASES: {
            get: async (/** @type {string} */ k) => (k in objetos ? objeto(k) : null),
            head: async (/** @type {string} */ k) => (k in objetos ? objeto(k) : null)
        },
        ASSETS: { fetch: async (/** @type {Request} */ r) => { estaticos.push(new URL(r.url).pathname); return new Response(PAGINA, { headers: { 'content-type': 'text/html' } }); } }
    };
}
const pedir = async (/** @type {string} */ caminho, /** @type {Record<string, string>} */ objetos, metodo = 'GET') => {
    const { default: w } = await carregar();
    const r = await w.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, { method: metodo }), ambiente(objetos));
    return { r, corpo: metodo === 'HEAD' ? '' : await r.text() };
};
const BETA = { 'latest.json': '{"versao":"2.1.0-beta.509"}', 'instalar.sh': '#!/usr/bin/env bash\necho instala\n', 'NOTAS.md': '## notas', 'sniper-v2.1.0-beta.509.zip': 'ZIP', 'sniper-v2.1.0-beta.509.zip.sha256': 'S', 'beta/latest.json': '{"versao":"2.1.0-beta.516"}', 'beta/instalar.sh': '#!/usr/bin/env bash\necho beta\n' };
const STABLE = { ...BETA, 'latest.json': '{"versao":"2.1.0"}', 'sniper-v2.1.0.zip': 'ZIP STABLE' };

test('517: sem stable, a raiz não distribui nada: latest.json e notas 404, zips beta 404', async () => {
    for (const c of ['/latest.json', '/NOTAS.md', '/sniper-v2.1.0-beta.509.zip', '/sniper-v2.1.0-beta.509.zip.sha256']) {
        const { r, corpo } = await pedir(c, BETA);
        assert.equal(r.status, 404, c);
        assert.match(corpo, /stable/, c);
    }
});

test('517: sem stable, o /instalar.sh não instala: explica, aponta para os testers e sai com erro', async () => {
    const { r, corpo } = await pedir('/instalar.sh', BETA);
    assert.equal(r.status, 200, 'o curl -f mostra a mensagem em vez de um erro mudo');
    assert.doesNotMatch(corpo, /echo instala/);
    assert.match(corpo, /^#!\/usr\/bin\/env bash\n/);
    assert.match(corpo, /stable[\s\S]*\/testers[\s\S]*exit 1\s*$/);
    assert.match(r.headers.get('cache-control') || '', /no-cache|no-store/);
});

test('517: com uma stable na raiz, tudo volta a sair dela; os zips beta da raiz continuam fora', async () => {
    assert.equal((await pedir('/latest.json', STABLE)).corpo, '{"versao":"2.1.0"}');
    assert.match((await pedir('/instalar.sh', STABLE)).corpo, /echo instala/);
    assert.equal((await pedir('/sniper-v2.1.0.zip', STABLE)).corpo, 'ZIP STABLE');
    assert.equal((await pedir('/sniper-v2.1.0-beta.509.zip', STABLE)).r.status, 404);
});

test('517: os canais dos testers não mudam', async () => {
    assert.equal((await pedir('/beta/latest.json', BETA)).corpo, '{"versao":"2.1.0-beta.516"}');
    assert.match((await pedir('/beta/instalar.sh', BETA)).corpo, /echo beta/);
});

test('517: as páginas da instalação mostram a inscrição sem stable e o comando com ela', async () => {
    for (const c of ['/', '/instalar', '/testers/obrigado']) {
        const sem = await pedir(c, BETA);
        assert.equal(sem.r.status, 200, c);
        assert.match(sem.corpo, /Inscrever-me/, c);
        assert.doesNotMatch(sem.corpo, /curl|se-stable|sem-stable/, c);
        const com = await pedir(c, STABLE);
        assert.match(com.corpo, /curl/, c);
        assert.doesNotMatch(com.corpo, /Inscrever-me|se-stable|sem-stable/, c);
    }
    const cabeca = await pedir('/', BETA, 'HEAD');
    assert.equal(cabeca.r.status, 200);
});

test('517: cada página construída com as duas versões passa pelo Worker; o site já não tem o comando fixo', () => {
    const w = JSON.parse(fs.readFileSync(path.join(RAIZ, 'site', 'wrangler.json'), 'utf8'));
    for (const c of ['/', '/instalar', '/testers/obrigado']) assert.ok(w.assets.run_worker_first.includes(c), c);
    const verificar = fs.readFileSync(path.join(RAIZ, 'site', 'scripts', 'verificar.mjs'), 'utf8');
    assert.match(verificar, /se-stable/, 'o build confere que as páginas com as duas versões passam pelo Worker');
    for (const f of ['index.astro', 'instalar.astro']) {
        assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, 'site', 'src', 'pages', f), 'utf8'), /<Comando\b/, f);
    }
});

test('517: o README, a referência e o guia de outro computador dizem que, sem stable, é só para os testers, e dão o comando deles', () => {
    for (const f of ['README.md', path.join('docs', 'INSTALAR-NOUTRO-COMPUTADOR.md'), path.join('docs', 'REFERENCIA.md')]) {
        const texto = fs.readFileSync(path.join(RAIZ, f), 'utf8');
        assert.match(texto, /ainda não há uma versão stable/i, f);
        assert.ok(texto.includes('https://rodrigonascimento.dev/testers'), f);
        assert.ok(texto.includes('curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash\n'), f); // R530: sem chave; o computador liga-se à conta
        assert.ok(!texto.includes('--chave'), f);
    }
});
