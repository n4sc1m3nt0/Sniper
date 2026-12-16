// R499 (D417): a imagem do ecrã principal da CLI para o Início, gerada do código da própria CLI (os estados de demonstração), não
// desenhada à mão: desenha o `EcraEstado` com o Ink, lê as cores dos escapes de 24 bits e escreve um SVG em `public/ecra-<id>.svg`.
// Corre-se à mão (`npm run ecra`) quando o ecrã muda; o SVG fica no repositório.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.env.FORCE_COLOR = '3';
const cli = new URL('../../cli/', import.meta.url);
const requerer = createRequire(new URL('package.json', cli));
const { createElement: h } = requerer('react');
const { render } = await import(requerer.resolve('ink-testing-library'));
const { EcraEstado } = await import(new URL('src/app.js', cli));
const { ESTADOS_DEMO } = await import(new URL('src/dados-demo.js', cli));
const { ASPETO } = await import(new URL('src/aspeto.js', cli));

const COLUNAS = 100, LINHAS = 30, CW = 8.4, LH = 18, FONTE = 14, MARGEM = 20, BARRA = 34;
const xml = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hex = (r, g, b) => `#${[r, g, b].map(n => Number(n).toString(16).padStart(2, '0')).join('')}`;

/** Uma linha com escapes SGR → células { ch, fg, bg, negrito }. */
function celulas(linha) {
    const fora = [];
    let fg = null, bg = null, negrito = false;
    const re = /\u001B\[([0-9;]*)m|([^\u001B]+)/gu;
    for (const m of linha.matchAll(re)) {
        if (m[2] !== undefined) { for (const ch of m[2]) fora.push({ ch, fg, bg, negrito }); continue; }
        const p = (m[1] || '0').split(';').map(Number);
        for (let i = 0; i < p.length; i++) {
            const c = p[i];
            if (c === 0) { fg = null; bg = null; negrito = false; }
            else if (c === 1) negrito = true;
            else if (c === 22) negrito = false;
            else if (c === 39) fg = null;
            else if (c === 49) bg = null;
            else if ((c === 38 || c === 48) && p[i + 1] === 2) { const cor = hex(p[i + 2], p[i + 3], p[i + 4]); if (c === 38) fg = cor; else bg = cor; i += 4; }
        }
    }
    return fora;
}

function svg(quadro) {
    const linhas = quadro.split('\n').slice(0, LINHAS);
    const largura = Math.round(COLUNAS * CW + 2 * MARGEM), altura = Math.round(LINHAS * LH + 2 * MARGEM + BARRA);
    const partes = [];
    linhas.forEach((linha, y) => {
        const cs = celulas(linha);
        const topo = BARRA + MARGEM + y * LH;
        let x = 0;
        while (x < cs.length) { // fundos por corridas
            const bg = cs[x].bg; let fim = x;
            while (fim < cs.length && cs[fim].bg === bg) fim++;
            if (bg && bg.toLowerCase() !== ASPETO.fundo.toLowerCase()) partes.push(`<rect x="${(MARGEM + x * CW).toFixed(1)}" y="${topo}" width="${((fim - x) * CW).toFixed(1)}" height="${LH}" fill="${bg}"/>`);
            x = fim;
        }
        x = 0;
        while (x < cs.length) { // texto por corridas com a mesma cor e peso
            const { fg, negrito } = cs[x]; let fim = x;
            while (fim < cs.length && cs[fim].fg === fg && cs[fim].negrito === negrito) fim++;
            const texto = cs.slice(x, fim).map(c => c.ch).join('');
            // Cada palavra na sua célula: os browsers não guardam os espaços dentro de um <text>, e o texto escorregava.
            for (const m of texto.matchAll(/\S+/gu)) {
                const inicio = x + [...texto.slice(0, m.index)].length, n = [...m[0]].length;
                partes.push(`<text x="${(MARGEM + inicio * CW).toFixed(1)}" y="${topo + 13}" fill="${fg ?? ASPETO.texto}"${negrito ? ' font-weight="700"' : ''} textLength="${(n * CW).toFixed(1)}" lengthAdjust="spacingAndGlyphs">${xml(m[0])}</text>`);
            }
            x = fim;
        }
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="O ecrã principal do Sniper no terminal">
<rect width="${largura}" height="${altura}" rx="12" fill="${ASPETO.fundo}"/>
<rect width="${largura}" height="${BARRA}" rx="12" fill="#2A2B2F"/><rect y="${BARRA - 12}" width="${largura}" height="12" fill="#2A2B2F"/>
<circle cx="22" cy="17" r="6" fill="#FF5F57"/><circle cx="42" cy="17" r="6" fill="#FEBC2E"/><circle cx="62" cy="17" r="6" fill="#28C840"/>
<text x="${largura / 2}" y="22" fill="#9A9AA2" font-size="13" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif">sniper</text>
<g font-family="SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace" font-size="${FONTE}">
${partes.join('\n')}
</g>
</svg>
`;
}

for (const id of process.argv.slice(2).length ? process.argv.slice(2) : ['espera', 'terminou']) {
    const estado = ESTADOS_DEMO.find(e => e.id === id);
    if (!estado) throw new Error(`não há o estado ${id}`);
    const r = render(h(EcraEstado, { estado, colunas: COLUNAS, linhas: LINHAS, versao: '' }));
    const destino = fileURLToPath(new URL(`../public/ecra-${id}.svg`, import.meta.url));
    writeFileSync(destino, svg(r.lastFrame()));
    r.unmount();
    console.log(`escrito ${destino}`);
}
