// R509: o desenho de um quadro do Ink (texto com escapes de 24 bits) em SVG, para os ecrãs da demonstração (`demo.mjs`) e, no browser, para o ciclo na abertura do Início (R577). Vem do
// `ecra.mjs` (R499, R502), que desenhava a imagem fixa do ecrã principal e saiu quando a demonstração a substituiu.

import { caminhoDosPontos } from '../src/demonstracao/pontos.mjs';
import { ASPETO } from '../../cli/src/aspeto.js';

export const COLUNAS = 120;
export const LINHAS = 36; // o tamanho em que o sniper mostra tudo
const CW = 8.4, LH = 18, FONTE = 14, MARGEM = 20, BARRA = 34;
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

const meio = [CW / 2, LH / 2];
/** R571 (D505): as molduras, as barras e os blocos desenham-se à medida da célula, para tocarem uns nos outros com qualquer letra. Um sinal seguido de iguais é uma peça só. */
function desenho(ch, x, y, n, cor) {
    const f = v => Number(v.toFixed(2)), rect = (dx, dy, l, a) => `<rect x="${f(x + dx)}" y="${f(y + dy)}" width="${f(l)}" height="${f(a)}" fill="${cor}"/>`;
    const traco = d => `<path d="${d}" fill="none" stroke="${cor}"/>`, [mx, my] = [x + meio[0], y + meio[1]].map(f), bloco = '▁▂▃▄▅▆▇█'.indexOf(ch) + 1;
    if (ch === '─') return rect(0, LH / 2 - 0.5, n * CW, 1);
    if (ch === '━') return rect(0, LH / 2 - 1, n * CW, 2);
    if (bloco) return rect(0, LH * (1 - bloco / 8), n * CW, LH * bloco / 8);
    if (ch === '│') return rect(CW / 2 - 0.5, 0, 1, LH);
    if (ch === '▌') return rect(0, 0, CW / 2, LH);
    if (ch === '▏') return rect(0, 2, 2, LH - 4);
    if (ch === '╭') return traco(`M${mx} ${f(y + LH)}V${f(my + 4)}Q${mx} ${my} ${f(mx + 4)} ${my}H${f(x + CW)}`);
    if (ch === '╮') return traco(`M${mx} ${f(y + LH)}V${f(my + 4)}Q${mx} ${my} ${f(mx - 4)} ${my}H${f(x)}`);
    if (ch === '╰') return traco(`M${mx} ${f(y)}V${f(my - 4)}Q${mx} ${my} ${f(mx + 4)} ${my}H${f(x + CW)}`);
    if (ch === '╯') return traco(`M${mx} ${f(y)}V${f(my - 4)}Q${mx} ${my} ${f(mx - 4)} ${my}H${f(x)}`);
    if (ch === '●') return `<circle cx="${mx}" cy="${my}" r="3.6" fill="${cor}"/>`;
    if (ch === '○') return `<circle cx="${mx}" cy="${my}" r="3.4" fill="none" stroke="${cor}" stroke-width="1.2"/>`;
    if (ch === '◉') return `<circle cx="${mx}" cy="${my}" r="4" fill="none" stroke="${cor}"/><circle cx="${mx}" cy="${my}" r="1.9" fill="${cor}"/>`;
    if (ch === '■') return rect(1, LH / 2 - 3, CW - 2, 6);
    if (ch === '□') return `<rect x="${f(x + 1.5)}" y="${f(y + LH / 2 - 2.5)}" width="${f(CW - 3)}" height="5" fill="none" stroke="${cor}"/>`;
    return null;
}
const BRAILLE = /^[\u2800-\u28FF]$/u;
const SEGUIDOS = new Set('─━▁▂▃▄▅▆▇█');

/** O desenho de uma linha do terminal, a `y` linhas do topo. R578: à parte, para o ciclo do Início só trocar as linhas que mudaram. @param {string} linha @param {number} y */
export function svgDaLinha(linha, y) {
    const partes = [];
    {
        const cs = celulas(linha);
        const topo = BARRA + MARGEM + y * LH;
        let x = 0;
        while (x < cs.length) { // fundos por corridas
            const bg = cs[x].bg; let fim = x;
            while (fim < cs.length && cs[fim].bg === bg) fim++;
            if (bg && bg.toLowerCase() !== ASPETO.fundo.toLowerCase()) partes.push(`<rect x="${(MARGEM + x * CW).toFixed(1)}" y="${topo}" width="${((fim - x) * CW).toFixed(1)}" height="${LH}" fill="${bg}" shape-rendering="crispEdges"/>`);
            x = fim;
        }
        x = 0;
        while (x < cs.length) { // texto por corridas com a mesma cor e peso
            const { fg, bg, negrito } = cs[x]; let fim = x;
            while (fim < cs.length && cs[fim].fg === fg && cs[fim].bg === bg && cs[fim].negrito === negrito) fim++;
            const texto = cs.slice(x, fim).map(c => c.ch), cor = fg ?? ASPETO.texto;
            for (let i = 0; i < texto.length;) {
                let n = 1;
                const px = MARGEM + (x + i) * CW, feito = c => desenho(c, 0, 0, 1, cor) !== null;
                if (texto[i] === ' ') { i++; continue; }
                if (BRAILLE.test(texto[i])) {
                    while (BRAILLE.test(texto[i + n] ?? '')) n++;
                    if (fg !== bg) partes.push(`<path d="${caminhoDosPontos(texto.slice(i, i + n).join(''), CW, LH, px, topo)}" fill="none" stroke="${cor}" stroke-width="3.1" stroke-linecap="round"/>`);
                } else if (feito(texto[i])) {
                    while (SEGUIDOS.has(texto[i]) && texto[i + n] === texto[i]) n++;
                    partes.push(desenho(texto[i], px, topo, n, cor));
                } else { // cada palavra na sua célula: os browsers não guardam os espaços dentro de um <text>, e o texto escorregava
                    while (i + n < texto.length && texto[i + n] !== ' ' && !feito(texto[i + n]) && !BRAILLE.test(texto[i + n])) n++;
                    partes.push(`<text x="${px.toFixed(1)}" y="${topo + 13}" fill="${cor}"${negrito ? ' font-weight="700"' : ''} textLength="${(n * CW).toFixed(1)}" lengthAdjust="spacingAndGlyphs">${xml(texto.slice(i, i + n).join(''))}</text>`);
                }
                i += n;
            }
            x = fim;
        }
    }
    return partes.join('\n');
}

/** R598 (D545): a letra do terminal é sempre a do site. Na página vem do `site.css`; uma imagem não carrega ficheiros, por isso leva-a dentro (`letra`). */
const LETRA = "'JetBrains Mono Terminal', Menlo, Consolas, monospace";

export function svg(quadro, rotulo, { colunas = COLUNAS, linhas: altas = LINHAS, letra = '' } = {}) {
    const largura = Math.round(colunas * CW + 2 * MARGEM), altura = Math.round(altas * LH + 2 * MARGEM + BARRA);
    const partes = quadro.split('\n').slice(0, altas).map(svgDaLinha).filter(Boolean);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="${xml(rotulo)}">${letra ? `\n<style>${letra}</style>` : ''}
<rect width="${largura}" height="${altura}" rx="12" fill="${ASPETO.fundo}"/>
<rect width="${largura}" height="${BARRA}" rx="12" fill="#2A2B2F"/><rect y="${BARRA - 12}" width="${largura}" height="12" fill="#2A2B2F"/>
<circle cx="22" cy="17" r="6" fill="#FF5F57"/><circle cx="42" cy="17" r="6" fill="#FEBC2E"/><circle cx="62" cy="17" r="6" fill="#28C840"/>
<text x="${largura / 2}" y="22" fill="#9A9AA2" font-size="13" text-anchor="middle" font-family="${LETRA}">sniper</text>
<g font-family="${LETRA}" font-size="${FONTE}">
${partes.join('\n')}
</g>
</svg>
`;
}

