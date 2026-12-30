import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R324 (U15a, D308): as Configurações ganham a linha «Turmas» (entre a Hora H e a Automação). O Enter abre a mesma escolha de turmas de hoje
// e o Esc volta às Configurações. Perto da hora H (D160) e sem leitor de turmas a linha diz porquê e não abre nada. (A U15b tirou depois as teclas `t` e `a` do Estado.)
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { EcraConfiguracoes, FluxoConfiguracoes, LINHAS_DAS_CONFIGURACOES } = await import('../src/ecra-configuracoes.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const BAIXO = '\u001B[B';
const proposta = { erro: null, grupos: [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] }], jaPreenchidas: 0 };
const PROPS = { escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => proposta };
const base = { modo: 'simulacao', hora: '14:32', horaH: '15:00', credenciais: { utilizador: true, palavraPasse: true }, colunas: 100, linhas: 30 };

test('as linhas das Configurações: a Turmas fica entre a Hora H e a Automação', () => {
    assert.deepEqual([...LINHAS_DAS_CONFIGURACOES], ['credenciais', 'modo', 'horaH', 'turmas', 'automacao', 'vagas', 'verificacao', 'limpeza']); // R549 (D478): a das vagas, a última
});

test('a linha Turmas diz o que faz, ou porque não está disponível (sem leitor, ou perto da hora H)', async () => {
    const com = render(h(EcraConfiguracoes, { ...base, comTurmas: true, cursor: 3 }));
    await esperar();
    assert.match(com.lastFrame(), /Escolha\s+escolher as turmas/);
    assert.match(com.lastFrame(), /Enter abre a escolha/);
    cleanup();
    const sem = render(h(EcraConfiguracoes, { ...base, comTurmas: false, cursor: 3 }));
    await esperar();
    assert.match(sem.lastFrame(), /Escolha\s+indisponível/);
    cleanup();
    const perto = render(h(EcraConfiguracoes, { ...base, comTurmas: true, janela: true, cursor: 3 }));
    await esperar();
    assert.match(perto.lastFrame(), /Escolha\s+fechado perto da hora H/);
    cleanup();
});

test('o Enter na linha Turmas abre-as só com leitor e fora da hora H; nas outras linhas nada muda', async () => {
    for (const [props, abre] of [[{ comTurmas: true }, true], [{ comTurmas: false }, false], [{ comTurmas: true, janela: true }, false]]) {
        const abertos = [];
        const instancia = render(h(FluxoConfiguracoes, { ...base, ...props, cursorInicial: 3, aoAbrir: q => abertos.push(q) }));
        await esperar();
        instancia.stdin.write('\r');
        await esperar();
        assert.deepEqual(abertos, abre ? ['turmas'] : [], JSON.stringify(props));
        cleanup();
    }
});

async function aConfiguracoes() {
    const instancia = render(h(App, PROPS));
    await esperar();
    instancia.stdin.write('c');
    await esperar();
    return instancia;
}

test('na App: c, três vezes ↓ e Enter abrem a escolha de turmas; o Esc volta às Configurações, com o cursor onde estava', async () => {
    const instancia = await aConfiguracoes();
    for (let i = 0; i < 3; i += 1) { instancia.stdin.write(BAIXO); await esperar(); }
    const antes = instancia.lastFrame();
    instancia.stdin.write('\r');
    await esperar();
    assert.match(instancia.lastFrame(), /Turmas ─+ 1\/1/);
    instancia.stdin.write('\u001B');
    await esperar();
    assert.equal(instancia.lastFrame(), antes);
    cleanup();
});

test('na App: a tecla `t` do Estado já não abre as turmas (R325, U15b)', async () => {
    const instancia = render(h(App, PROPS));
    await esperar();
    const estado = instancia.lastFrame();
    instancia.stdin.write('t');
    await esperar();
    assert.doesNotMatch(instancia.lastFrame(), /Turmas ─+ 1\/1/);
    assert.equal(instancia.lastFrame(), estado);
    cleanup();
});

test('na App: depois de abrir as turmas pelas Configurações, o Esc no Estado seguinte não volta lá (o «anterior» não fica preso)', async () => {
    const instancia = await aConfiguracoes();
    for (let i = 0; i < 3; i += 1) { instancia.stdin.write(BAIXO); await esperar(); }
    instancia.stdin.write('\r');
    await esperar();
    instancia.stdin.write('\u001B');
    await esperar();
    instancia.stdin.write('\u001B');
    await esperar();
    const estado = instancia.lastFrame();
    instancia.stdin.write('c');
    await esperar();
    for (let i = 0; i < 3; i += 1) { instancia.stdin.write(BAIXO); await esperar(); }
    instancia.stdin.write('\r');
    await esperar();
    instancia.stdin.write('\u001B');
    await esperar();
    instancia.stdin.write('\u001B');
    await esperar();
    assert.equal(instancia.lastFrame(), estado, 'segunda vez: o mesmo caminho, sem ficar preso');
    cleanup();
});
