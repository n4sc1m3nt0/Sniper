'use strict';
// R542 (D467): a privacidade, os termos e o centro de ajuda são páginas próprias. O que se protege: encontram-se de todas as páginas, dizem
// quem recebe os dados (os serviços que o Worker e a conta usam de facto), e a ajuda não manda correr um comando que não existe.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, '..', 'site');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(site, f), 'utf8');

test('542: as três páginas existem, estão no sitemap e no rodapé de todas as páginas', () => {
    const base = ler('src/layouts/Base.astro');
    const rodape = base.slice(base.indexOf('<footer'));
    for (const p of ['privacidade', 'termos', 'ajuda']) {
        assert.ok(fs.existsSync(path.join(site, 'src/pages', `${p}.astro`)), p);
        assert.ok(ler('public/sitemap.txt').split('\n').includes(`https://rodrigonascimento.dev/${p}`), `sitemap: ${p}`);
        assert.ok(rodape.includes(`href="/${p}"`), `rodapé: ${p}`);
    }
});

test('542: a privacidade diz quem trata os dados, os prazos, os direitos e o contacto', () => {
    const t = ler('src/pages/privacidade.astro');
    const worker = `${ler('wrangler.json')}${ler('src/dados.ts')}`;
    assert.ok(/supabase/i.test(worker) && /d1_databases/.test(worker), 'os serviços que o site usa');
    for (const s of ['Supabase', 'Cloudflare', 'Resend', 'CONTACTO_TESTERS', '30 dias', 'CNPD', 'Responsável']) assert.ok(t.includes(s), s);
    assert.match(ler('src/pages/testers.astro'), /href="\/privacidade"/);
    assert.match(ler('src/pages/testers.astro'), /href="\/termos"/);
});

test('542: cada comando que a ajuda manda correr existe', () => {
    const t = ler('src/pages/ajuda.astro');
    const { scripts } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    const npm = [...t.matchAll(/npm run ([a-z:-]+)/g)].map(m => m[1]);
    assert.ok(npm.length >= 3);
    for (const c of npm) assert.ok(scripts[c], `npm run ${c}`);
    const linha = fs.readFileSync(path.join(__dirname, '..', 'cli/src/ajuda-da-linha.js'), 'utf8');
    for (const [, c] of t.matchAll(/<code>sniper ([a-z-]+)<\/code>/g)) assert.ok(linha.includes(`'sniper ${c}'`), `sniper ${c}`);
});
