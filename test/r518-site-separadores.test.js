const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R518 (D428, pedido do dono): os marcadores das listas não parecem menus, os passos numerados são números simples, cada separador
// trata do seu assunto (Instalar: instalar e atualizar; Releases: o histórico; Beta: a inscrição e os canais) e o onboarding dos
// testers tem um guia para depois da aprovação.
const SITE = path.join(__dirname, '..', 'site');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(SITE, f), 'utf8');

test('518: os marcadores das listas não são setas, e os passos não têm círculos', () => {
    const css = ler('src/styles/site.css');
    const marcador = css.match(/ul\.pontos li::before \{[^}]*\}/)?.[0] || '';
    assert.doesNotMatch(marcador, /[▸▶►›>]/);
    assert.match(marcador, /border-radius: 50%/);
    const passo = css.match(/ol\.percurso li::before \{[^}]*\}/)?.[0] || '';
    assert.match(passo, /counter\(passo\)/);
    assert.doesNotMatch(passo, /border|border-radius/);
    assert.doesNotMatch(css, /ol\.percurso::after/);
});

test('518: cada separador trata do seu assunto', () => {
    const instalar = ler('src/pages/instalar.astro');
    assert.doesNotMatch(instalar, /nightl/i, 'os canais explicam-se na página Beta');
    assert.match(instalar, /href="\/testers"/);
    const releases = ler('src/pages/releases.astro');
    assert.doesNotMatch(releases, /assinad|chave que recebem|sniper atualizar/, 'o Releases é só o histórico');
    const beta = ler('src/pages/testers.astro');
    assert.match(beta, /Beta ou nightly/);
    assert.doesNotMatch(beta.split('id="privacidade"')[1], /nightl/i, 'a nota de privacidade fala só de dados');
    assert.match(beta, /href="\/testers\/guia"/);
});

test('518: o guia dos testers cobre instalar, ligar o computador (R530), atualizar, diagnóstico e sair, e está no sitemap', () => {
    const guia = ler('src/pages/testers/guia.astro');
    assert.ok(!guia.includes('--chave'), 'R530: já não há chaves para copiar');
    for (const t of ['beta/instalar.sh | bash</pre>', 'href="/ligar"', 'sniper entrar', '--canal nightly', 'sniper atualizar', 'sniper enviar-diagnostico', 'CONTACTO_TESTERS', 'Sair da beta']) assert.ok(guia.includes(t), t);
    assert.ok(ler('public/sitemap.txt').includes('https://rodrigonascimento.dev/testers/guia'));
    assert.match(ler('src/pages/testers/obrigado.astro'), /testers\/guia/);
    assert.match(ler('src/components/Instalacao.astro'), /testers\/guia/, 'quem já tem o acesso aprovado encontra o guia');
});
