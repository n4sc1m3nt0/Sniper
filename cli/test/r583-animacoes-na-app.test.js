import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';
import { painelDe } from './ajudas/paineis.js';

// R583 (D518): as animações na app a correr: começam com o acontecimento, acabam sozinhas e, em repouso, o sniper não escreve nada no terminal.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink');
const { Terminal } = await import('./ajudas/terminal.js'); // depois das cores: também importa a Ink
const { App } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { PONTOS } = await import('../src/movimento.js');

const espera = ms => new Promise(r => setTimeout(r, ms));
const ate = async (condicao, frase) => { for (let i = 0; i < 300; i++) { if (condicao()) return; await espera(25); } assert.fail(frase); };
function abrir({ semMovimento = false } = {}) {
    const bruto = ESTADOS_DEMO.find(e => e.id === 'espera'), daBase = painelDeDemonstracao(bruto);
    const agora = { estado: bruto, painel: { ...daBase, aoVivo: { ...daBase.aoVivo, ativo: false } } }, terminal = new Terminal(120, 36), cru = [];
    const stdout = Object.assign(new EventEmitter(), { columns: 120, rows: 36, isTTY: true, write: s => { terminal.escrever(String(s)); cru.push(String(s)); return true; } });
    const stdin = Object.assign(new EventEmitter(), { isTTY: true, setEncoding() {}, setRawMode() {}, resume() {}, pause() {}, ref() {}, unref() {}, read: () => null });
    const relogio = new Date('2026-02-10T14:32:00');
    const app = render(h(App, { ler: () => agora.estado, lerPainel: () => agora.painel, intervaloMs: 60, agora: () => relogio, semMovimento }), /** @type {any} */ ({ stdout, stdin, alternateScreen: true, exitOnCtrlC: false, patchConsole: false, interactive: true }));
    return { agora, terminal, cru, fechar: () => app.unmount() };
}
const MARCA_DE_FUNDO = '48;2;240;56;107m';

test('583: em repouso não se escreve nada; uma cadeira a gravar põe o spinner a andar e, no fim, volta o repouso', { timeout: 30_000 }, async () => {
    const a = abrir();
    try {
        await ate(() => /Alvos/.test(a.terminal.texto()), 'o ecrã não abriu');
        await espera(400);
        const antes = a.cru.length;
        await espera(500);
        assert.equal(a.cru.length, antes, 'em repouso escreveu no terminal');
        const parado = a.agora.painel;
        a.agora.painel = { ...parado, aoVivo: { ...parado.aoVivo, ativo: true }, cadeiras: parado.cadeiras.map((c, i) => (i === 1 ? { ...c, etapa: 'gravar' } : c)) };
        const vistos = new Set();
        await ate(() => { const m = new RegExp(`([${PONTOS.join('')}]) CB`).exec(painelDe(a.terminal.texto(), 'Alvos')?.texto ?? ''); if (m) vistos.add(m[1]); return vistos.size >= 3; }, 'o spinner não andou');
        a.agora.painel = parado;
        await ate(() => /○ CB/.test(a.terminal.texto()), 'o spinner não parou');
        await espera(1200);
        const depois = a.cru.length;
        await espera(500);
        assert.equal(a.cru.length, depois, 'o ecrã não voltou ao repouso');
    } finally { a.fechar(); }
});

test('583: uma tecla acende ao carregar e apaga-se sozinha', { timeout: 30_000 }, async () => {
    const { render: abrirNoTeste } = await import('ink-testing-library'), a = abrirNoTeste(h(App, {})), ultima = () => a.lastFrame()?.split('\n').at(-1) ?? '';
    try {
        await ate(() => ultima().includes('↑↓'), 'o ecrã não abriu');
        await espera(100);
        const desde = a.frames.length;
        a.stdin.write('\u001B[B');
        await ate(() => a.frames.slice(desde).some(q => q.includes(MARCA_DE_FUNDO)), 'a tecla não acendeu');
        await ate(() => !a.lastFrame()?.includes(MARCA_DE_FUNDO), 'a tecla não se apagou');
        assert.ok(ultima().includes('↑↓'));
    } finally { a.unmount(); }
});

test('583: com --no-motion nada se mexe: nem o spinner nem as teclas', { timeout: 30_000 }, async () => {
    const a = abrir({ semMovimento: true });
    try {
        await ate(() => /Alvos/.test(a.terminal.texto()), 'o ecrã não abriu');
        a.agora.painel = { ...a.agora.painel, aoVivo: { ...a.agora.painel.aoVivo, ativo: true }, cadeiras: a.agora.painel.cadeiras.map((c, i) => (i === 1 ? { ...c, etapa: 'gravar' } : c)) };
        await ate(() => /◌ CB/.test(a.terminal.texto()), 'falta o sinal parado');
        await espera(200);
        const antes = a.cru.length;
        await espera(600);
        assert.equal(a.cru.length, antes);
    } finally { a.fechar(); }
    const { render: abrirNoTeste } = await import('ink-testing-library'), b = abrirNoTeste(h(App, { semMovimento: true }));
    try {
        await espera(200);
        b.stdin.write('\u001B[B');
        await espera(300);
        assert.ok(b.frames.length > 1 && !b.frames.some(q => q.includes(MARCA_DE_FUNDO)));
    } finally { b.unmount(); }
});
