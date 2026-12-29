// R499: confere o site construído (`dist/`) depois de cada `npm run build`. Falha com a lista do que está mal.
// - cada página: lang="pt-PT", um só h1, title e description, nada inline (a CSP recusa-o), nada de outro domínio;
// - as ligações e os recursos internos existem;
// - o que o site afirma bate com o repositório: a chave do instalador, o número de garantias, o comando.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash, createPublicKey } from 'node:crypto';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const raiz = new URL('../../', import.meta.url).pathname;
const erros = [];
const paginas = readdirSync(dist).filter(f => f.endsWith('.html'));

const existe = caminho => {
    const p = caminho.split('#')[0].split('?')[0];
    if (p === '/' ) return existsSync(join(dist, 'index.html'));
    if (/^\/(?:(?:beta|nightly)\/)?(?:latest\.json|NOTAS\.md)$|^\/(?:beta\/)?instalar\.sh$/.test(p)) return true; // servidos pelo Worker, do R2 (R516: e os ficheiros públicos de cada canal)
    return existsSync(join(dist, p)) || existsSync(join(dist, `${p}.html`));
};

for (const f of paginas) {
    const html = readFileSync(join(dist, f), 'utf8');
    const e = m => erros.push(`${f}: ${m}`);
    if (!/<html lang="pt-PT"/.test(html)) e('sem lang="pt-PT"');
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) e('não tem exatamente um h1');
    if (!/<title>[^<]+<\/title>/.test(html)) e('sem title');
    if (!/<meta name="description" content="[^"]+"/.test(html)) e('sem description');
    if (/<script(?![^>]*\bsrc=)[^>]*>/.test(html)) e('tem um script inline');
    if (/<style[\s>]/.test(html) || /\sstyle="/.test(html)) e('tem estilos inline');
    if (/\son[a-z]+="/.test(html)) e('tem um atributo de evento inline');
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
        if (/^https?:\/\//.test(url)) {
            if (!url.startsWith('https://rodrigonascimento.dev')) e(`pede ou liga a outro domínio: ${url}`);
        } else if (url.startsWith('/') && !existe(url)) e(`ligação interna partida: ${url}`);
        else if (url.startsWith('#') && url.length > 1 && !html.includes(`id="${url.slice(1)}"`)) e(`âncora partida: ${url}`);
    }
    if (/noindex/.test(html)) e('tem noindex (D415: o site é indexável)');
    // R513: o endereço oficial é o que o Worker serve e o sitemap lista (`/`, `/instalar`), nunca o ficheiro do build (`/instalar.html`, que redireciona).
    if (f !== '404.html') {
        const oficial = `https://rodrigonascimento.dev/${f === 'index.html' ? '' : f.replace(/\.html$/, '')}`;
        for (const [nome, re] of [['canonical', /<link rel="canonical" href="([^"]*)"/], ['og:url', /<meta property="og:url" content="([^"]*)"/]]) {
            const achado = html.match(re)?.[1];
            if (achado !== oficial) e(`o ${nome} é ${achado ?? 'nenhum'}, não ${oficial}`);
        }
    } else if (/rel="canonical"|property="og:url"/.test(html)) e('a página de erro não tem endereço oficial');
}
// R514: a nota de privacidade dos testers tem de dizer para onde se escreve; sem o contacto, não se publica.
// R517 (D427): uma página com as duas versões da instalação tem de passar pelo Worker, que deixa só uma.
{
    const primeiro = JSON.parse(readFileSync(new URL('../wrangler.json', import.meta.url), 'utf8')).assets.run_worker_first;
    for (const p of readdirSync(dist, { recursive: true }).map(String).filter(f => f.endsWith('.html'))) {
        const html = readFileSync(join(dist, p), 'utf8');
        const aberturas = (html.match(/<!--se-stable-->/g) || []).length;
        if (aberturas !== (html.match(/<!--\/se-stable-->/g) || []).length || (html.match(/<!--sem-stable-->/g) || []).length !== (html.match(/<!--\/sem-stable-->/g) || []).length) erros.push(`${p}: marcadores se-stable/sem-stable desemparelhados`);
        const caminho = '/' + p.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
        if (aberturas && !primeiro.includes(caminho)) erros.push(`${p}: tem as duas versões da instalação, mas ${caminho} não passa pelo Worker (run_worker_first)`);
    }
}

// R516 (D426): a página Releases é uma casca; sem os marcadores, o Worker não tem onde pôr os cartões.
if (paginas.includes('releases.html')) {
    const html = readFileSync(join(dist, 'releases.html'), 'utf8');
    for (const m of ['resumo', 'stable', 'beta', 'nightly']) if (!html.includes(`<!--releases:${m}-->`)) erros.push(`releases.html: falta o marcador <!--releases:${m}--> (o Worker põe lá os cartões)`);
} else erros.push('falta a página releases.html');

for (const f of ['testers.html']) {
    const html = existsSync(join(dist, f)) ? readFileSync(join(dist, f), 'utf8') : '';
    if (!/href="mailto:[^"@]+@[^"]+"/.test(html)) erros.push(`${f}: a nota de privacidade não tem o contacto (CONTACTO_TESTERS em src/dados.ts)`);
}
// Os scripts só pedem a este site e, desde a R521 (D431), ao projeto Supabase das contas (SUPABASE_URL em src/dados.ts). Na
// biblioteca do Supabase há endereços que nunca se pedem: as ligações das mensagens para o GitHub e o localhost por omissão.
const projetoSupabase = (/export const SUPABASE_URL = '([^']*)'/.exec(readFileSync(new URL('../src/dados.ts', import.meta.url), 'utf8')) || [])[1] || '';
if (projetoSupabase && !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(projetoSupabase)) erros.push(`SUPABASE_URL não é o endereço de um projeto Supabase: ${projetoSupabase}`);
if (projetoSupabase) {
    const csp = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
    if (!new RegExp(`connect-src 'self' ${projetoSupabase.replace(/\./g, '\\.')};`).test(csp)) erros.push('a CSP (public/_headers) não deixa ligar ao projeto Supabase de src/dados.ts');
    const vars = JSON.parse(readFileSync(new URL('../wrangler.json', import.meta.url), 'utf8')).vars || {};
    if (vars.SUPABASE_URL !== projetoSupabase) erros.push('o SUPABASE_URL do Worker (wrangler.json) não é o de src/dados.ts');
}
for (const f of readdirSync(join(dist, 'a'))) {
    const t = readFileSync(join(dist, 'a', f), 'utf8');
    for (const [url] of t.matchAll(/https?:\/\/[a-z0-9.-]+(:\d+)?/gi)) {
        if (/^https:\/\/(www\.)?rodrigonascimento\.dev$|^http:\/\/www\.w3\.org$/.test(url) || (projetoSupabase && url === projetoSupabase)) continue;
        if (/^supabase\./.test(f) && /^https:\/\/github\.com$|^http:\/\/localhost:9999$/.test(url)) continue;
        if (/^ecras\./.test(f) && url === 'https://react.dev') continue; // R571: uma mensagem de erro do React, que não é pedida
        erros.push(`a/${f}: pede ${url}`);
    }
}

const dados = readFileSync(new URL('../src/dados.ts', import.meta.url), 'utf8');
const instalar = readFileSync(join(raiz, 'instalar.sh'), 'utf8');
const pem = instalar.match(/CHAVE_OFICIAL='(-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----)'/)?.[1];
if (!pem || !dados.includes(pem)) erros.push('a chave pública do site não é a do instalar.sh');
else {
    const impressao = createHash('sha256').update(createPublicKey(pem).export({ type: 'spki', format: 'der' })).digest('hex');
    if (!dados.includes(impressao)) erros.push(`a impressão digital do site não é a da chave do instalar.sh (${impressao})`);
}
const garantias = (readFileSync(join(raiz, 'docs/GARANTIAS.md'), 'utf8').match(/^## G\d+ ·/gm) || []).length;
if (!dados.includes(`GARANTIAS = ${garantias};`)) erros.push(`o site diz outro número de garantias (são ${garantias})`);
const readme = readFileSync(join(raiz, 'README.md'), 'utf8');
const comando = dados.match(/COMANDO = '([^']+)'/)?.[1];
if (!comando || !readme.includes(comando)) erros.push('o comando de instalação não é o do README');

if (erros.length) { console.error(`[site] ${erros.length} problema(s):\n- ${erros.join('\n- ')}`); process.exit(1); }
console.log(`[site] ${paginas.length} páginas conferidas.`);
