import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { passosDoOnboarding, precisaDeBoasVindas } = await import('../src/onboarding.js');
const { executar } = await import('../src/entrada.js');
const inkReal = await import('ink');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

const FALTAM = { existe: false, utilizador: false, palavraPasse: false };
const PREENCHIDAS = { existe: true, utilizador: true, palavraPasse: true };
const SEGREDO = 'segredo-inventado-xyz';
const dados = { erro: null, resumo: { total: 0, confirmadas: 0, itens: [], incertas: [] }, registo: [] };

test('R126: são quatro passos, Conta · Turmas · Ensaio · Pronto, e o atual é o primeiro por fazer', () => {
    const p = passosDoOnboarding({ credenciais: FALTAM, turmasPorEscolher: 3 });
    assert.deepEqual(p.passos.map(x => x.nome), ['Conta', 'Turmas', 'Ensaio', 'Pronto']);
    assert.equal(p.atual, 1);
    assert.deepEqual(p.passos.map(x => x.feito), [false, false, false, false]);
    const q = passosDoOnboarding({ credenciais: PREENCHIDAS, turmasPorEscolher: 2 });
    assert.equal(q.atual, 2);
    assert.deepEqual(q.passos.map(x => x.feito), [true, false, false, false]);
    const r = passosDoOnboarding({ credenciais: PREENCHIDAS, turmasPorEscolher: 0 });
    assert.equal(r.atual, 3, 'sem turmas por escolher, o próximo é o ensaio');
});

test('R126: o ensaio e o «Pronto» nunca contam como feitos por esta CLI (não há registo de ensaio)', () => {
    const p = passosDoOnboarding({ credenciais: PREENCHIDAS, turmasPorEscolher: 0 });
    assert.equal(p.passos[2].feito, false);
    assert.equal(p.passos[3].feito, false);
});

test('D121: só há boas-vindas no primeiro arranque (sem .env completo ou sem proposta) e nunca com --arranque sozinho', () => {
    assert.equal(precisaDeBoasVindas({ credenciais: FALTAM, turmasPorEscolher: 0 }), true);
    assert.equal(precisaDeBoasVindas({ credenciais: { existe: true, utilizador: true, palavraPasse: false }, turmasPorEscolher: 0 }), true);
    assert.equal(precisaDeBoasVindas({ credenciais: PREENCHIDAS, turmasPorEscolher: 4 }), true, 'turmas ainda por escolher');
    assert.equal(precisaDeBoasVindas({ credenciais: PREENCHIDAS, turmasPorEscolher: 0 }), false);
});

class Saida extends EventEmitter {
    constructor() { super(); this.isTTY = true; this.columns = 100; this.rows = 30; this.escrito = ''; }
    write(t, ...r) { this.escrito += t; const cb = r.find(x => typeof x === 'function'); if (cb) cb(); return true; }
    getWindowSize() { return [this.columns, this.rows]; }
}
class Entrada extends EventEmitter {
    constructor() { super(); this.isTTY = true; this.dados = null; }
    escrever(d) { this.dados = d; this.emit('readable'); this.emit('data', d); }
    read() { const d = this.dados; this.dados = null; return d; }
    setEncoding() {} setRawMode() {} resume() {} pause() {} ref() {} unref() {}
}
const corre = async (argv, credenciais, grupos) => {
    const stdout = new Saida(), stdin = new Entrada();
    const execucao = executar({ argv, env: {}, stdin, stdout, stderr: new Saida(), sinais: new EventEmitter(), lerAutomacao: () => ({ plano: { ok: false, passos: [] }, estado: null, alvo: null }), lerDados: () => dados, lerCredenciais: () => credenciais, lerTurmas: () => ({ grupos: new Array(grupos).fill({}) }), renderizar: inkReal.render, agora: () => new Date('2026-11-29T10:05:00.000Z'), versao: '2.0.126', intervaloMs: 1000 });
    await espera(80);
    const inicio = semCor(stdout.escrito);
    stdin.escrever('\u0003'); await new Promise(r => setTimeout(r, 40)); stdin.escrever('\u0003');
    await execucao;
    return inicio;
};

// ---------- R157: o passo «Automação» na barra, só onde a automação existe (macOS) ----------

test('R157: com a automação disponível são cinco passos, Automação antes de Pronto, e nunca conta como feito', () => {
    const p = passosDoOnboarding({ credenciais: PREENCHIDAS, turmasPorEscolher: 0, comAutomacao: true });
    assert.deepEqual(p.passos.map(x => x.nome), ['Conta', 'Turmas', 'Ensaio', 'Automação', 'Pronto']);
    assert.deepEqual(p.passos.map(x => x.feito), [true, true, false, false, false]);
    assert.equal(p.atual, 3);
});

test('R157: sem a automação (ou sem dizer nada) a barra continua com os quatro passos de sempre', () => {
    for (const extra of [{}, { comAutomacao: false }]) {
        const p = passosDoOnboarding({ credenciais: FALTAM, turmasPorEscolher: 0, ...extra });
        assert.deepEqual(p.passos.map(x => x.nome), ['Conta', 'Turmas', 'Ensaio', 'Pronto']);
    }
});
