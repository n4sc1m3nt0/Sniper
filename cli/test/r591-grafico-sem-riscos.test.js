import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R591 (D525): no Terminal.app há um espaço entre as letras de uma linha e as da seguinte, e o gráfico da ligação, feito de letras, aparecia cortado por riscos pretos. Cada célula do gráfico pinta-se
// por inteiro, com o fundo; o topo da curva esbate-se. As letras ficam, da mesma cor do fundo, para um terminal sem cor.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { corDaResposta, curva } = await import('../src/curva.js');
const { misturar } = await import('../src/aspeto.js');

const rgb = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(';');
/** As células do gráfico: `{ ch, frente, fundo }`. */
function celulas(q) {
    const fora = [];
    for (const l of q.split('\n')) { let frente = '', fundo = ''; for (const m of l.matchAll(/\u001B\[([0-9;]*)m|(.)/gu)) { if (m[2] === undefined) { if (m[1].startsWith('38;2;')) frente = m[1].slice(5); if (m[1].startsWith('48;2;')) fundo = m[1].slice(5); if (m[1] === '49') fundo = ''; } else if (/[\u2801-\u28FF]/u.test(m[2])) fora.push({ ch: m[2], frente, fundo }); } }
    return fora;
}
const ecra = (tempos, c = 140, l = 45) => {
    const e = ESTADOS_DEMO.find(x => x.id === 'espera'), estado = structuredClone(juntarPainel(e, painelDeDemonstracao(e)));
    Object.assign(estado.painel.aoVivo.ligacao, { amostras: tempos.map(ms => ({ em: '', estado: 200, ms })), ultimaMs: tempos.at(-1) });
    estado.alvos = estado.alvos.map(({ etapa, passo, ...a }) => a); estado.prontidao = estado.prontidao.map(({ aVerificar, ...p }) => p);
    return celulas(renderToString(h(EcraEstado, { estado, colunas: c, linhas: l, foco: 3, zoom: true, vivas: TECLAS_VIVAS }), { columns: c }));
};

test('591: cada célula do gráfico está pintada por inteiro, sem uma letra que se veja', () => {
    for (const tempos of [Array(40).fill(80), Array.from({ length: 60 }, (_, i) => Math.round(400 + 350 * Math.sin(i / 4)))]) {
        const cs = ecra(tempos);
        assert.ok(cs.length > 100);
        for (const c of cs) { assert.notEqual(c.fundo, ''); assert.equal(c.fundo, c.frente, c.ch); }
    }
});

test('591: uma célula cheia tem a cor do tempo, e o topo da curva é a mesma cor, esbatida', () => {
    const cor = corDaResposta(80), cs = ecra(Array(40).fill(80)), tons = new Set(cs.map(c => c.fundo));
    assert.ok(tons.has(rgb(cor)));
    const possiveis = new Set(Array.from({ length: 8 }, (_, i) => rgb(misturar(cor, 0.35 + 0.65 * (i + 1) / 8))));
    for (const tom of tons) assert.ok(possiveis.has(tom), tom);
});

test('591: quanto de cada célula está cheio: tudo por baixo da curva, nada por cima', () => {
    const c = curva([50, 50, 50, 50, 50, 50], 6, 4); // o topo da escala é 100: metade da altura
    assert.deepEqual(c.cheias, [Array(6).fill(0), Array(6).fill(0), Array(6).fill(1), Array(6).fill(1)]);
    const d = curva([62.5, 62.5, 62.5, 62.5], 6, 4);
    assert.deepEqual(d.cheias[1], Array(6).fill(0.5));
    c.linhas.concat(d.linhas).forEach((l, i) => [...l].forEach((ch, k) => assert.equal(ch !== ' ', c.cheias.concat(d.cheias)[i][k] > 0)));
});

test('591: no ecrã, uma célula meio cheia é mais escura do que uma cheia', () => {
    const quantos = [55, 60, 65, 70, 75, 80, 85, 90, 95].map(ms => new Set(ecra(Array(40).fill(ms)).map(c => c.fundo)).size);
    assert.ok(quantos.some(n => n > 1), 'o topo da curva esbate-se');
});
