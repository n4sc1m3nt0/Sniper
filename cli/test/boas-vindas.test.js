import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { passosDoOnboarding, precisaDeBoasVindas } = await import('../src/onboarding.js');
const { EcraBoasVindas } = await import('../src/ecra-boas-vindas.js');
const { AppEstado } = await import('../src/app-estado.js');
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

test('R126: o ecrã mostra «Passo n de 4», os quatro passos e como saltar; sem fundo pintado e sem valores', () => {
    const f = render(h(EcraBoasVindas, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.125', credenciais: FALTAM, turmasPorEscolher: 3 }));
    try {
        const t = semCor(f.lastFrame());
        assert.match(t, /Passo 1 de 4/);
        for (const nome of ['Conta', 'Turmas', 'Ensaio', 'Pronto']) assert.match(t, new RegExp(nome));
        assert.match(t, /Credenciais/);
        assert.match(t, /Enter começa/);
        assert.match(t, /s salta/);
        assert.match(t, /Nada disto grava no site real/, 'diz que não grava (regra 1)');
        assert.doesNotMatch(f.lastFrame(), /\u001B\[4[0-7]m|\u001B\[48;/, 'nenhum fundo pintado');
        assert.ok(!t.includes(SEGREDO));
    } finally { f.unmount(); }
});

test('R126: em terminal estreito (compacto) o ecrã continua a dizer o passo', () => {
    const f = render(h(EcraBoasVindas, { colunas: 40, linhas: 12, modo: 'gravacao', versao: '2.0.125', credenciais: PREENCHIDAS, turmasPorEscolher: 2 }));
    try {
        const t = semCor(f.lastFrame());
        assert.match(t, /Passo 2 de 4/);
        assert.match(t, /GRAVAÇÃO REAL|gravação real/i, 'o modo aparece sempre (D90)');
    } finally { f.unmount(); }
});

test('R126: AppEstado com «boasVindas»: Enter segue para o arranque, «s» salta tudo para o estado, «q» sai', async () => {
    const props = { ler: () => dados, modo: 'simulacao', versao: '2.0.125', intervaloMs: 1000, arranque: FALTAM, boasVindas: { turmasPorEscolher: 3 } };
    const a = render(h(AppEstado, props));
    try {
        assert.match(semCor(a.lastFrame()), /Passo 1 de 4/);
        a.stdin.write('\r'); await espera(60);
        assert.match(semCor(a.lastFrame()), /Credenciais/);
        assert.doesNotMatch(semCor(a.lastFrame()), /Passo 1 de 4/);
    } finally { a.unmount(); }
    const b = render(h(AppEstado, props));
    try {
        b.stdin.write('s'); await espera(60);
        assert.match(semCor(b.lastFrame()), /Por UC/, 'salta o onboarding inteiro');
    } finally { b.unmount(); }
    const c = render(h(AppEstado, { ...props, arranque: PREENCHIDAS, boasVindas: null }));
    try { assert.doesNotMatch(semCor(c.lastFrame()), /Passo 1 de 4/, 'sem o pedido não há boas-vindas'); } finally { c.unmount(); }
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
    const execucao = executar({ estiloAntigo: true, argv, env: {}, stdin, stdout, stderr: new Saida(), sinais: new EventEmitter(), lerAutomacao: () => ({ plano: { ok: false, passos: [] }, estado: null, alvo: null }), lerDados: () => dados, lerCredenciais: () => credenciais, lerTurmas: () => ({ grupos: new Array(grupos).fill({}) }), renderizar: inkReal.render, agora: () => new Date('2026-11-29T10:05:00.000Z'), versao: '2.0.126', intervaloMs: 1000 });
    await espera(80);
    const inicio = semCor(stdout.escrito);
    stdin.escrever('q');
    await execucao;
    return inicio;
};

test('D121: a entrada abre as boas-vindas só no primeiro arranque; --arranque sozinho não as traz', async () => {
    assert.match(await corre([], FALTAM, 0), /Passo 1 de 4/, 'sem credenciais');
    assert.match(await corre([], PREENCHIDAS, 3), /Passo 2 de 4/, 'credenciais feitas, turmas por escolher');
    assert.doesNotMatch(await corre([], PREENCHIDAS, 0), /Passo \d de 4/, 'tudo pronto: direto ao estado');
    const forcado = await corre(['--arranque'], PREENCHIDAS, 0);
    assert.match(forcado, /Credenciais/);
    assert.doesNotMatch(forcado, /Passo \d de 4/);
});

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

test('R157: o ecrã de boas-vindas diz «Passo n de 5» e descreve a automação; sem ela diz «de 4»', () => {
    const com = render(h(EcraBoasVindas, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.157', credenciais: FALTAM, turmasPorEscolher: 0, comAutomacao: true }));
    const sem = render(h(EcraBoasVindas, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.157', credenciais: FALTAM, turmasPorEscolher: 0 }));
    try {
        const t = semCor(com.lastFrame());
        assert.match(t, /Passo 1 de 5/);
        assert.match(t, /Automação/);
        assert.match(t, /despertar/i);
        assert.match(semCor(sem.lastFrame()), /Passo 1 de 4/);
        assert.doesNotMatch(semCor(sem.lastFrame()), /Automação/);
    } finally { com.unmount(); sem.unmount(); }
});

test('R157: o AppEstado só mostra os cinco passos quando a automação existe e pode abrir-se (plano ok); uma leitura que lança dá quatro', () => {
    const props = { ler: () => dados, modo: 'simulacao', versao: '2.0.157', intervaloMs: 1000, arranque: FALTAM, boasVindas: { turmasPorEscolher: 0 }, executarAutomacao: () => ({ ok: true }) };
    const ok = render(h(AppEstado, { ...props, lerAutomacao: () => ({ plano: { ok: true, passos: [] }, estado: null, alvo: null }) }));
    const nao = render(h(AppEstado, { ...props, lerAutomacao: () => ({ plano: { ok: false, passos: [], motivo: 'x' }, estado: null, alvo: null }) }));
    const lanca = render(h(AppEstado, { ...props, lerAutomacao: () => { throw new Error('x'); } }));
    const sem = render(h(AppEstado, props.arranque ? { ...props, executarAutomacao: undefined } : props));
    try {
        assert.match(semCor(ok.lastFrame()), /Passo 1 de 5/);
        assert.match(semCor(nao.lastFrame()), /Passo 1 de 4/);
        assert.match(semCor(lanca.lastFrame()), /Passo 1 de 4/);
        assert.match(semCor(sem.lastFrame()), /Passo 1 de 4/);
    } finally { ok.unmount(); nao.unmount(); lanca.unmount(); sem.unmount(); }
});

test('R157: a linha da automação cabe inteira em 80 colunas (as linhas dos passos não se cortam)', () => {
    const f = render(h(EcraBoasVindas, { colunas: 80, linhas: 24, modo: 'simulacao', versao: '2.0.157', credenciais: FALTAM, turmasPorEscolher: 0, comAutomacao: true }));
    try { assert.match(semCor(f.lastFrame()), /Automação · Agendador sozinho e despertar do Mac \(só macOS\)\./); } finally { f.unmount(); }
});
