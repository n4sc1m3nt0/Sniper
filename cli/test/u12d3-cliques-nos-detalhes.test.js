import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R321 (U12d-3, D268, D306): nos Detalhes um clique numa linha de alvo escolhe-o, como ↑↓; nunca abre nem muda de ecrã (D305).
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { acaoDoClique } = await import('../src/clique.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const clique = (x, y, extra = {}) => ({ tipo: 'carrega', botao: 'esquerdo', x, y, shift: false, alt: false, ctrl: false, ...extra });
const REGIOES = [
    { id: 'alvo:2', x: 3, y: 10, largura: 40, altura: 1 },
    { id: '?', x: 3, y: 30, largura: 8, altura: 1 },
    { id: 'linha:1', x: 3, y: 12, largura: 40, altura: 1 },
    { id: 'turma:1', x: 3, y: 14, largura: 40, altura: 1 }
];

test('acaoDoClique nos Detalhes: só a linha de alvo dá o índice; teclas, linhas e turmas não dão nada', () => {
    assert.deepEqual(acaoDoClique({ evento: clique(4, 10), regioes: REGIOES, ecra: 'detalhes' }), { tipo: 'alvo', indice: 2 });
    for (const y of [30, 12, 14, 1]) assert.equal(acaoDoClique({ evento: clique(4, y), regioes: REGIOES, ecra: 'detalhes' }), null, `y=${y}`);
});

test('acaoDoClique nos Detalhes: as mesmas guardas (só esquerdo carregado, sem modificadores)', () => {
    for (const extra of [{ tipo: 'solta' }, { botao: 'direito' }, { botao: 'meio' }, { shift: true }, { alt: true }, { ctrl: true }]) {
        assert.equal(acaoDoClique({ evento: clique(4, 10, extra), regioes: REGIOES, ecra: 'detalhes' }), null, JSON.stringify(extra));
    }
});

async function montar() {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const vistas = [];
    const instancia = render(h(App, { rato, aoRato: (evento, regioes) => vistas.push(regioes) }));
    await esperar();
    instancia.stdin.write('d');
    await esperar();
    const regiao = id => { ouvinte(clique(1, 1)); return vistas.at(-1).find(r => r.id === id); };
    const clicar = async id => { const r = regiao(id); assert.ok(r, `a região «${id}» existe`); ouvinte(clique(r.x + 1, r.y)); await esperar(); };
    return { instancia, clicar, regiao };
}

test('clicar no alvo 1 nos Detalhes deixa o quadro igual ao de carregar ↓ uma vez', async () => {
    const a = await montar();
    const antes = a.instancia.lastFrame();
    await a.clicar('alvo:1');
    const porClique = a.instancia.lastFrame();
    cleanup();
    const b = await montar();
    b.instancia.stdin.write('\u001B[B');
    await esperar();
    const porTecla = b.instancia.lastFrame();
    cleanup();
    assert.notEqual(porClique, antes, 'mudou o alvo mostrado');
    assert.equal(porClique, porTecla);
});

test('clicar duas vezes no mesmo alvo continua nos Detalhes, sem mudar mais nada', async () => {
    const a = await montar();
    await a.clicar('alvo:2');
    const uma = a.instancia.lastFrame();
    await a.clicar('alvo:2');
    assert.equal(a.instancia.lastFrame(), uma);
    cleanup();
});

test('depois de escolher nos Detalhes, o Esc volta ao Estado com a mesma escolha (como com as setas)', async () => {
    const a = await montar();
    await a.clicar('alvo:2');
    a.instancia.stdin.write('\u001B');
    await esperar();
    const porClique = a.instancia.lastFrame();
    cleanup();
    const b = await montar();
    for (let i = 0; i < 2; i += 1) { b.instancia.stdin.write('\u001B[B'); await esperar(); }
    b.instancia.stdin.write('\u001B');
    await esperar();
    assert.equal(porClique, b.instancia.lastFrame());
    cleanup();
});
