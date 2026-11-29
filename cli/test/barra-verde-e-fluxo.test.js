import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { BarraProgresso } = await import('../src/componentes.js');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { AppEstado } = await import('../src/app-estado.js');
const { executar, emFluxo } = await import('../src/entrada.js');

const VERDE = '\u001B[38;2;169;216;160m━';
const LILAS = '\u001B[38;2;185;180;242m━';

test('D129: a barra confirmada é verde no ecrã de estado, com ou sem incertas, e lilás nos passos', () => {
    assert.ok(render(h(BarraProgresso, { valor: 2, total: 5, confirmado: true })).lastFrame().includes(VERDE));
    assert.ok(render(h(BarraProgresso, { valor: 2, total: 5 })).lastFrame().includes(LILAS), 'sem a marca continua lilás (passos de «Escolher turmas»)');
    const dados = { erro: null, registo: [], resumo: { total: 3, confirmadas: 1, incertas: [], atualizadoEm: null, itens: [{ nome: 'A', estado: 'feito' }] } };
    const q = render(h(EcraEstado, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '1', dados })).lastFrame();
    const linha = q.split('\n').find(l => l.includes('1/3') && l.includes('╌'));
    assert.ok(linha.includes(VERDE) && !linha.includes(LILAS), 'o ecrã de estado usa verde, não lilás, na barra');
});

test('D124: só o JetBrains (JediTerm) corre em fluxo', () => {
    assert.equal(emFluxo({ TERMINAL_EMULATOR: 'JetBrains-JediTerm' }), true);
    assert.equal(emFluxo({ TERMINAL_EMULATOR: 'outro' }), false);
    assert.equal(emFluxo({ TERM_PROGRAM: 'Apple_Terminal' }), false);
    assert.equal(emFluxo({}), false);
});

test('D124: a entrada pede o ecrã alternativo fora do JetBrains e não o pede dentro', async () => {
    const { EventEmitter } = await import('node:events');
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async env => {
        let opcoes;
        const falso = { waitUntilExit: async () => {}, unmount() {} };
        await executar({
            argv: [], env: { TERM: 'xterm-256color', ...env }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            renderizar: (_el, o) => { opcoes = o; return falso; }, criarElemento: props => props
        });
        return opcoes;
    };
    assert.equal((await correr({})).alternateScreen, true);
    assert.equal((await correr({ TERMINAL_EMULATOR: 'JetBrains-JediTerm' })).alternateScreen, false);
});

test('D124: em fluxo o ecrã fica uma linha mais baixo do que o terminal (o Ink não limpa o terminal)', () => {
    const props = { ler: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [], confirmadas: 0 }, registo: [] }), modo: 'simulacao', versao: '1', intervaloMs: 100000 };
    const a = render(h(AppEstado, props));
    const b = render(h(AppEstado, { ...props, emFluxo: true }));
    const normal = a.lastFrame().split('\n').length;
    const fluxo = b.lastFrame().split('\n').length;
    a.unmount(); b.unmount();
    assert.equal(fluxo, normal - 1);
});
