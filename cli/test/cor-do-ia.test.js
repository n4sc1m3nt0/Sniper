// R266 (U13a, D265): o iA tem uma cor própria, o laranja. Só significa iA (como o verde, o amarelo e o rosa só significam estado), por isso tem de se
// distinguir das outras cores do tema e ter 4,5:1 com o fundo e com a linha selecionada (D163). Há uma só peça que a usa (`TextoIA`).
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';

const { render } = await import('ink-testing-library');
const { ASPETO } = await import('../src/aspeto.js');
const pecas = await import('../src/pecas.js');

const lin = c => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const canais = hex => [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16)));
const luminancia = hex => { const [r, g, b] = canais(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** CIE Lab (D65) e distância ΔE76, como no teste da cor de marca. */
const lab = hex => {
    const [r, g, b] = canais(hex);
    const [X, Y, Z] = [0.4124 * r + 0.3576 * g + 0.1805 * b, 0.2126 * r + 0.7152 * g + 0.0722 * b, 0.0193 * r + 0.1192 * g + 0.9505 * b];
    const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [fx, fy, fz] = [f(X / 0.95047), f(Y), f(Z / 1.08883)];
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};
const distancia = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');

/** A cor de primeiro plano (r,g,b) de cada célula de um quadro com cores de 24 bits. */
function coresDoQuadro(quadro) {
    let fg = null;
    const saida = [];
    for (const m of quadro.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
        if (m[2] !== undefined) { saida.push({ c: m[2], fg }); continue; }
        const p = m[1].split(';');
        for (let i = 0; i < p.length; i++) {
            if (p[i] === '0' || p[i] === '39') fg = null;
            else if (p[i] === '38' && p[i + 1] === '2') { fg = p.slice(i + 2, i + 5).join(','); i += 4; } else if (p[i] === '48' && p[i + 1] === '2') i += 4;
        }
    }
    return saida;
}

test('a cor do iA existe, tem 4,5:1 com o fundo e com a linha selecionada', () => {
    assert.match(ASPETO.ia, /^#[0-9A-F]{6}$/i);
    assert.ok(contraste(ASPETO.ia, ASPETO.fundo) >= 4.5, `fundo ${contraste(ASPETO.ia, ASPETO.fundo).toFixed(2)}`);
    assert.ok(contraste(ASPETO.ia, ASPETO.selecao) >= 4.5, `selecao ${contraste(ASPETO.ia, ASPETO.selecao).toFixed(2)}`);
});

test('a cor do iA distingue-se de todas as outras cores do tema (ΔE76 de pelo menos 25)', () => {
    for (const papel of ['marca', 'vermelho', 'sucesso', 'aviso', 'dados', 'texto', 'secundario']) {
        assert.ok(distancia(ASPETO.ia, ASPETO[papel]) >= 25, `${papel}: ΔE ${distancia(ASPETO.ia, ASPETO[papel]).toFixed(1)}`);
    }
});

test('o laranja só significa iA: nenhum estado o usa', () => {
    assert.ok(!Object.values(pecas.COR_DO_ESTADO).includes(ASPETO.ia));
    for (const papel of Object.keys(ASPETO)) if (papel !== 'ia') assert.notEqual(ASPETO[papel].toLowerCase(), ASPETO.ia.toLowerCase(), papel);
});

test('TextoIA escreve o texto na cor do iA, e só nela', () => {
    const q = render(h(pecas.TextoIA, null, 'iA')).lastFrame();
    const letras = coresDoQuadro(q).filter(x => x.c === 'i' || x.c === 'A');
    assert.equal(letras.length, 2);
    assert.ok(letras.every(x => x.fg === rgb(ASPETO.ia)), JSON.stringify(letras));
    const negrito = render(h(pecas.TextoIA, { negrito: true }, 'Autopiloto iA')).lastFrame();
    assert.match(negrito, /\u001B\[1m/);
    assert.ok(coresDoQuadro(negrito).filter(x => x.c.trim()).every(x => x.fg === rgb(ASPETO.ia)));
});

test('só o tema e a peça escrevem a cor do iA: o resto da CLI usa a peça', () => {
    const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
    const quemUsa = fs.readdirSync(src).filter(f => f.endsWith('.js')).filter(f => /\bT\.ia\b|FF8A3D/i.test(fs.readFileSync(path.join(src, f), 'utf8'))).sort();
    assert.deepEqual(quemUsa, ['aspeto.js', 'luzes.js', 'pecas.js']); // R591: as luzes do screensaver usam todas as cores da CLI, sem texto
});
