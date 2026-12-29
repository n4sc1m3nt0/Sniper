import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';

// R322 (U12d-4, D268, D306): nas Turmas um clique numa turma do grupo aberto move o cursor, como ↑↓; NUNCA marca, desmarca, avança nem grava (D305).
// Marcar é o Espaço; o clique só aponta. Com a pergunta de saída aberta o clique não faz nada (não confirma, não cancela).
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { FluxoTurmas } = await import('../src/ecra-escolher-turmas.js');
const { acaoDoClique } = await import('../src/clique.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const clique = (x, y, extra = {}) => ({ tipo: 'carrega', botao: 'esquerdo', x, y, shift: false, alt: false, ctrl: false, ...extra });
const REGIOES = [
    { id: 'turma:3', x: 3, y: 10, largura: 40, altura: 1 },
    { id: 'alvo:1', x: 3, y: 12, largura: 40, altura: 1 },
    { id: 'linha:1', x: 3, y: 14, largura: 40, altura: 1 },
    { id: '?', x: 3, y: 30, largura: 8, altura: 1 }
];
const proposta = { erro: null, grupos: [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6'] }, { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }], jaPreenchidas: 0 };

test('acaoDoClique nas Turmas: só `turma:N` dá o índice; o resto não dá nada; fora das Turmas `turma:N` não dá nada', () => {
    assert.deepEqual(acaoDoClique({ evento: clique(4, 10), regioes: REGIOES, ecra: 'turmas' }), { tipo: 'turma', indice: 3 });
    for (const y of [12, 14, 30, 1]) assert.equal(acaoDoClique({ evento: clique(4, y), regioes: REGIOES, ecra: 'turmas' }), null, `y=${y}`);
    for (const ecra of [null, 'detalhes', 'configuracoes', 'ajuda', undefined]) assert.equal(acaoDoClique({ evento: clique(4, 10), regioes: REGIOES, ecra }), null, String(ecra));
});

test('acaoDoClique nas Turmas: as mesmas guardas e ids malformados', () => {
    for (const extra of [{ tipo: 'solta' }, { botao: 'direito' }, { botao: 'meio' }, { shift: true }, { alt: true }, { ctrl: true }]) {
        assert.equal(acaoDoClique({ evento: clique(4, 10, extra), regioes: REGIOES, ecra: 'turmas' }), null, JSON.stringify(extra));
    }
    for (const id of ['turma:x', 'turma:-1', 'turma:', 'turma:1:2', 'turma:1.5']) {
        assert.equal(acaoDoClique({ evento: clique(5, 5), regioes: [{ id, x: 1, y: 1, largura: 20, altura: 20 }], ecra: 'turmas' }), null, id);
    }
});

async function montar() {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const vistas = [];
    const instancia = render(h(App, { ...PROPS_DAS_CONFIGURACOES, rato, lerTurmas: () => proposta, aoRato: (evento, regioes) => vistas.push(regioes) }));
    await esperar();
    await abrirTurmas(async t => { instancia.stdin.write(t); await esperar(); });
    const regiao = id => { ouvinte(clique(1, 1)); return vistas.at(-1).find(r => r.id === id); };
    const clicar = async id => { const r = regiao(id); assert.ok(r, `a região «${id}» existe`); ouvinte(clique(r.x + 1, r.y)); await esperar(); };
    return { instancia, clicar, regiao };
}

test('clicar na turma 3 deixa o quadro igual ao de carregar ↓ três vezes', async () => {
    const a = await montar();
    const antes = a.instancia.lastFrame();
    await a.clicar('turma:3');
    const porClique = a.instancia.lastFrame();
    cleanup();
    const b = await montar();
    for (let i = 0; i < 3; i += 1) { b.instancia.stdin.write('\u001B[B'); await esperar(); }
    const porTecla = b.instancia.lastFrame();
    cleanup();
    assert.notEqual(porClique, antes);
    assert.equal(porClique, porTecla);
});

test('clicar na mesma turma duas vezes não a marca: nenhuma turma fica marcada (◉) e o grupo é o mesmo', async () => {
    const a = await montar();
    await a.clicar('turma:2');
    await a.clicar('turma:2');
    const quadro = a.instancia.lastFrame();
    assert.doesNotMatch(quadro, /◉/);
    assert.match(quadro, /TP2/);
    assert.match(quadro, /Análise Matemática/);
    cleanup();
});

test('o Espaço depois do clique marca a turma apontada (marcar continua a ser o teclado)', async () => {
    const a = await montar();
    await a.clicar('turma:4');
    a.instancia.stdin.write(' ');
    await esperar();
    const linha = a.instancia.lastFrame().split('\n').find(l => l.includes('TP5'));
    assert.match(linha, /◉/);
    cleanup();
});

test('com a pergunta de saída aberta o clique não faz nada: não confirma (não sai) nem cancela (a pergunta fica)', async () => {
    const cliqueRef = { current: null };
    let saiu = 0;
    const instancia = render(h(FluxoTurmas, { modo: 'simulacao', hora: '14:32', proposta, colunas: 100, linhas: 30, cliqueRef, gravar: () => ({ gravadas: 1 }), aoSair: () => { saiu += 1; }, aoTerminar: () => { saiu += 1; } }));
    await esperar();
    instancia.stdin.write(' ');
    await esperar();
    instancia.stdin.write('\r');
    await esperar();
    instancia.stdin.write('\u001B');
    await esperar();
    const pergunta = instancia.lastFrame();
    assert.match(pergunta, /Enter/, 'a pergunta está aberta');
    cliqueRef.current(1);
    await esperar();
    assert.equal(instancia.lastFrame(), pergunta);
    assert.equal(saiu, 0);
    cleanup();
});

test('FluxoTurmas: um índice fora do grupo, ou sem grupos, não faz nada; fechado o ecrã o ouvinte desaparece', async () => {
    const cliqueRef = { current: null };
    const instancia = render(h(FluxoTurmas, { modo: 'simulacao', hora: '14:32', proposta, colunas: 100, linhas: 30, cliqueRef }));
    await esperar();
    const antes = instancia.lastFrame();
    for (const mau of [-1, 6, 1.5, Number.NaN, undefined, '2']) { cliqueRef.current(mau); await esperar(); }
    assert.equal(instancia.lastFrame(), antes);
    instancia.unmount();
    assert.equal(cliqueRef.current, null);
    cleanup();
});
