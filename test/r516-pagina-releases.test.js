const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R516 (D426): a página Releases desenha-se no Worker, em cada pedido, a partir do `releases.json`, do `nightly/releases.json` e das
// notas de cada release no R2. Ninguém escreve cartões à mão. A versão diz se é stable ou beta: as betas que já saíram para todos
// (`onde: raiz`) são betas públicas, não stable. Todo o texto que vem do R2 é escapado.
const carregar = () => import(path.join(__dirname, '..', 'site', 'worker.mjs'));
const SHA = 'ab'.repeat(32);
const CASCA = '<html><body><h1>Releases</h1><!--releases:resumo--><h2 id="stable">Stable</h2><!--releases:stable--><h2 id="beta">Beta</h2><!--releases:beta--><h2 id="nightly">Nightly</h2><!--releases:nightly--></body></html>';
const rel = (/** @type {string} */ versao, onde = 'raiz', titulos = ['uma coisa']) => ({
    versao, onde, data: '2026-12-16T19:52:26Z', sha256: SHA, tamanho: 6_800_498, notas: `notas/sniper-v${versao}.md`,
    rondas: titulos.map((titulo, i) => ({ ronda: 500 + i, titulo }))
});

function ambiente(/** @type {Record<string, string>} */ objetos) {
    /** @type {string[]} */
    const lidos = [];
    return {
        lidos,
        RELEASES: {
            get: async (/** @type {string} */ k) => { lidos.push(k); return k in objetos ? { text: async () => objetos[k], body: objetos[k], httpEtag: '"x"', writeHttpMetadata: () => {} } : null; },
            head: async (/** @type {string} */ k) => (k in objetos ? { httpEtag: '"x"', writeHttpMetadata: () => {} } : null)
        },
        ASSETS: { fetch: async (/** @type {Request} */ r) => (new URL(r.url).pathname === '/releases' ? new Response(CASCA, { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('não', { status: 404 })) }
    };
}
const pagina = async (/** @type {Record<string, string>} */ objetos, metodo = 'GET') => {
    const { default: w } = await carregar();
    const env = ambiente(objetos);
    const r = await w.fetch(new Request('https://rodrigonascimento.dev/releases', { method: metodo }), env);
    return { r, html: await r.text(), env };
};
const secao = (/** @type {string} */ html, /** @type {string} */ id) => html.split(`<h2 id="${id}">`)[1].split('<h2 ')[0];

const HISTORICO = JSON.stringify({ formato: 1, releases: [rel('2.1.0-beta.515', 'beta', ['as nightlies e o envio de `diagnósticos`', 'os canais']), rel('2.1.0-beta.509'), rel('2.1.0-beta.497')] });
const NIGHTLY = JSON.stringify({ formato: 1, releases: [{ versao: '2.1.0-beta.515.nightly.202612162350', data: '2026-12-16T23:50:00Z', sha256: SHA, tamanho: 6_800_498, commit: '593fac7522e01694acd9ac934cd8f18ed73172b5', alteracoes: ['round 515: as nightlies'] }] });

test('516: sem nenhuma stable, a secção Stable diz que ainda não há, e as betas públicas ficam na Beta', async () => {
    const { r, html } = await pagina({ 'releases.json': HISTORICO, 'nightly/releases.json': NIGHTLY });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /text\/html/);
    assert.match(secao(html, 'stable'), /Ainda não há uma versão stable/);
    assert.match(secao(html, 'stable'), /2\.1\.0/, 'diz qual vai ser a primeira');
    const beta = secao(html, 'beta');
    assert.deepEqual([...beta.matchAll(/id="v-([^"]+)"/g)].map(m => m[1]), ['2.1.0-beta.515', '2.1.0-beta.509', '2.1.0-beta.497']);
    assert.equal(beta.match(/Só para beta testers/g)?.length, 1, 'só a mais recente diz onde se instala');
    assert.doesNotMatch(beta, /Pública/, 'R517: sem stable, nenhuma beta é pública');
    assert.match(secao(html, 'stable'), /beta testers/);
    assert.doesNotMatch(secao(html, 'stable'), /Instalar/);
});

const NOTAS = '# Os canais\n\nA introdução, numa frase.\n\n## Novo\n- **Nightlies.** Uma `por noite`.\n  E mais.\n';
test('516, 547: o cartão traz a data, o título, a introdução à vista e as notas, o tamanho e o sha256', async () => {
    for (const notas of [NOTAS, NOTAS.replace('# Os canais\n\n', '')]) {
        const { html } = await pagina({ 'releases.json': HISTORICO, 'notas/sniper-v2.1.0-beta.515.md': notas, 'notas/sniper-v2.1.0-beta.509.md': notas });
        const [cartao, seguinte] = secao(html, 'beta').split('id="v-2.1.0-beta.509"');
        assert.match(cartao, /16 de dezembro de 2026/);
        assert.match(cartao, /<p class="titulo">As nightlies e o envio de <code>diagnósticos<\/code><\/p>/);
        assert.match(cartao, /6,5 MB/);
        assert.match(cartao, new RegExp(SHA.slice(0, 12)));
        assert.match(cartao, /<p>A introdução, numa frase\.<\/p><details/, 'a introdução fica fora do que se abre');
        assert.match(cartao, /<details class="notas" open>[\s\S]*<h4>Novo<\/h4>[\s\S]*<strong>Nightlies\.<\/strong> Uma <code>por noite<\/code>\.\s*E mais\./);
        assert.doesNotMatch(cartao, /# /);
        assert.match(cartao, /mais recente/);
        assert.match(seguinte, /<details class="notas"><summary>/, 'só a mais recente vem aberta');
    }
});

test('549: os detalhes técnicos abrem-se à parte, sempre fechados, depois do que mudou', async () => {
    const com = `${NOTAS}\n## Detalhes técnicos\n- A resposta sai com \`no-store\` & <b>.\n`;
    const { html } = await pagina({ 'releases.json': HISTORICO, 'notas/sniper-v2.1.0-beta.515.md': com, 'notas/sniper-v2.1.0-beta.509.md': NOTAS });
    const [cartao, seguinte] = secao(html, 'beta').split('id="v-2.1.0-beta.509"');
    assert.match(cartao, /<details class="notas" open><summary>O que mudou<\/summary>[\s\S]*E mais\.<\/li><\/ul><\/details><details class="notas tecnicas"><summary>Detalhes técnicos<\/summary><ul class="pontos"><li>A resposta sai com <code>no-store<\/code> &amp; &lt;b&gt;\.<\/li><\/ul><\/details>/);
    assert.equal(cartao.match(/Detalhes técnicos/g)?.length, 1, 'o título não se repete lá dentro');
    assert.doesNotMatch(seguinte, /tecnicas/, 'sem detalhes, não há nada para abrir');
});

test('516, 547: a nightly não mostra os commits, e o resumo do topo dá a versão de cada canal', async () => {
    const { html } = await pagina({ 'releases.json': HISTORICO, 'nightly/releases.json': NIGHTLY });
    assert.match(secao(html, 'nightly'), /v2\.1\.0-beta\.515\.nightly\.202612162350/);
    assert.doesNotMatch(secao(html, 'nightly'), /round 515|<ul/);
    const resumo = html.split('<h2 id="stable">')[0];
    assert.match(resumo, /Stable[\s\S]*ainda não há[\s\S]*Beta[\s\S]*v2\.1\.0-beta\.515[\s\S]*Nightly[\s\S]*v2\.1\.0-beta\.515\.nightly/);
});

test('516: o que vem do R2 é escapado: nada de HTML nos títulos, nas notas nem nos commits', async () => {
    const mau = '<img src=x onerror=alert(1)>';
    const historico = JSON.stringify({ formato: 1, releases: [rel('2.1.0-beta.515', 'beta', [mau])] });
    const nightly = JSON.parse(NIGHTLY); nightly.releases[0].alteracoes = [mau];
    const { html } = await pagina({ 'releases.json': historico, 'nightly/releases.json': JSON.stringify(nightly), 'notas/sniper-v2.1.0-beta.515.md': `- ${mau} [ligação](javascript:alert(1))` });
    assert.ok(!html.includes('<img'), 'sem HTML vindo do R2');
    assert.ok(!html.includes('javascript:'), 'sem ligações vindas do R2');
    assert.match(html, /&lt;img/);
});

test('516: sem histórico, ou com um estragado, a página abre e diz que não há releases', async () => {
    for (const objetos of /** @type {Record<string, string>[]} */ ([{}, { 'releases.json': 'estragado', 'nightly/releases.json': '{"formato":1,"releases":[{"versao":"x"}]}' }])) {
        const { r, html } = await pagina(objetos);
        assert.equal(r.status, 200);
        assert.match(secao(html, 'beta'), /Ainda não há/);
        assert.match(secao(html, 'nightly'), /Ainda não há/);
    }
});

test('516: o HEAD não lê as notas; o wrangler.json manda /releases ao Worker; a casca tem os quatro marcadores', async () => {
    const { r, env } = await pagina({ 'releases.json': HISTORICO }, 'HEAD');
    assert.equal(r.status, 200);
    assert.ok(!env.lidos.some(k => k.startsWith('notas/')));
    const w = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'wrangler.json'), 'utf8'));
    assert.ok(w.assets.run_worker_first.includes('/releases'));
    assert.ok(w.assets.run_worker_first.includes('/releases.json'), 'o lançador lê o histórico pelo URL público');
    const astro = fs.readFileSync(path.join(__dirname, '..', 'site', 'src', 'pages', 'releases.astro'), 'utf8');
    for (const m of ['resumo', 'stable', 'beta', 'nightly']) assert.ok(astro.includes(`<!--releases:${m}-->`), m);
    assert.doesNotMatch(astro, /VERSOES/, 'nada escrito à mão');
});
