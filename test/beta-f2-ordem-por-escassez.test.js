'use strict';
// Beta F2 (decisão 4 da R440, P14 em docs/DESIGN-iA.md): a ordem por escassez é uma OPÇÃO. Por omissão (e com `"ordemDasUCs": "lista"`) o bot
// tenta as UCs pela ordem da lista, que pode ser a prioridade do aluno. Com `"ordemDasUCs": "escassez"` tenta primeiro as UCs com mais risco de
// esgotar: menos vagas vistas (`vagasVistas`, que o aluno escreve em cada UC) e, sem esse número, menos turmas aceites. A ordem das
// turmas dentro de cada UC nunca muda (é a preferência do aluno).
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');
const { ordenarUCs, sinalDeEscassez, linhaDaOrdem } = require('../src/ordemDasUCs');
const { validarConfig } = require('../src/config');

const A = { nome: 'A', opcoes: ['TP1', 'TP2', 'TP3'] };
const B = { nome: 'B', opcoes: ['TP1'] };
const C = { nome: 'C', opcoes: ['TP1', 'TP2'], vagasVistas: 40 };
const D = { nome: 'D', perfis: { T: ['T1'], PL: ['PL1', 'PL2', 'PL3', 'PL4'] }, vagasVistas: 5 };
const nomes = l => l.map(u => u.nome);

test('F2: por omissão e com "lista" a ordem é a da lista, sem cópias nem mudanças', () => {
    const ucs = [A, B, C, D];
    assert.deepEqual(nomes(ordenarUCs(ucs)), ['A', 'B', 'C', 'D']);
    assert.deepEqual(nomes(ordenarUCs(ucs, 'lista')), ['A', 'B', 'C', 'D']);
    assert.deepEqual(nomes(ordenarUCs(ucs, undefined)), ['A', 'B', 'C', 'D']);
    assert.deepEqual(nomes(ordenarUCs(ucs, 'vagas')), ['A', 'B', 'C', 'D'], 'um valor desconhecido nunca reordena');
});

test('F2: com "escassez", primeiro as vagas vistas (menos primeiro), depois as que não as têm por número de turmas (menos primeiro)', () => {
    assert.deepEqual(nomes(ordenarUCs([A, B, C, D], 'escassez')), ['D', 'C', 'B', 'A']);
});

test('F2: a ordenação é estável (empates mantêm a ordem da lista) e não muda a lista original nem as turmas', () => {
    const E = { nome: 'E', opcoes: ['X'] };
    const ucs = [A, E, B];
    const copia = JSON.parse(JSON.stringify(ucs));
    const ordenada = ordenarUCs(ucs, 'escassez');
    assert.deepEqual(nomes(ordenada), ['E', 'B', 'A']);
    assert.deepEqual(ucs, copia, 'a lista original fica igual');
    assert.deepEqual(ordenada[2].opcoes, ['TP1', 'TP2', 'TP3'], 'as turmas da UC não mudam de ordem');
    assert.notEqual(ordenada, ucs);
});

test('F2: o sinal de uma UC com perfis é o tipo com menos turmas; vagas vistas mandam sobre o número de turmas', () => {
    assert.deepEqual(sinalDeEscassez(D), { vagas: 5, turmas: 1 });
    assert.deepEqual(sinalDeEscassez(A), { vagas: null, turmas: 3 });
    for (const mau of [-1, 2.5, '3', null]) assert.deepEqual(sinalDeEscassez(/** @type {any} */ ({ nome: 'M', opcoes: ['1'], vagasVistas: mau })), { vagas: null, turmas: 1 }, 'vagas inválidas não contam');
    assert.deepEqual(nomes(ordenarUCs([B, { nome: 'Z', opcoes: ['1', '2', '3'], vagasVistas: 0 }], 'escassez')), ['Z', 'B']);
});

test('F2: a linha do registo diz a ordem só quando é a da escassez', () => {
    assert.equal(linhaDaOrdem([A, B], 'lista'), null);
    assert.equal(linhaDaOrdem([A, B]), null);
    assert.equal(linhaDaOrdem([D, B], 'escassez'), 'Ordem por escassez (ordemDasUCs): D (5 vagas), B (1 turma).');
});

test('F2: o config aceita "lista" e "escassez" e recusa o resto; vagasVistas é um inteiro ≥ 0', () => {
    const base = { unidadesCurriculares: [{ nome: 'X', opcoes: ['TP1'] }] };
    assert.doesNotThrow(() => validarConfig({ ...base, ordemDasUCs: 'escassez' }));
    assert.doesNotThrow(() => validarConfig({ ...base, ordemDasUCs: 'lista' }));
    assert.throws(() => validarConfig({ ...base, ordemDasUCs: 'vagas' }), /ordemDasUCs tem de ser "lista" ou "escassez"/);
    assert.doesNotThrow(() => validarConfig({ unidadesCurriculares: [{ nome: 'X', opcoes: ['TP1'], vagasVistas: 0 }] }));
    for (const mau of [-1, 2.5, '3', null]) {
        assert.throws(() => validarConfig({ unidadesCurriculares: [{ nome: 'X', opcoes: ['TP1'], vagasVistas: mau }] }), /vagasVistas tem de ser um número inteiro/);
    }
});

test('F2: o bot a sério, contra o mock e em simulação, visita primeiro a UC com menos vagas vistas e di-lo no registo', { timeout: 120_000 }, async (t) => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const { correrUmaVez, UCS_DO_MOCK } = require('../src/medir-abertura');
    const ultima = UCS_DO_MOCK[UCS_DO_MOCK.length - 1];
    const r = await correrUmaVez({ atrasoMs: 4000, maisConfig: { ordemDasUCs: 'escassez' }, porUC: { [ultima]: { vagasVistas: 1 } } });
    assert.ok(r.registo.some(l => l.includes(`Ordem por escassez (ordemDasUCs): ${ultima} (1 vaga)`)), r.registo.join('\n'));
    // A primeira UC visitada (a primeira linha «[UC]») é a de menos vagas; a primeira pronta depende de quando o mock abre, no meio da volta.
    const visitada = r.registo.map(l => /\s\s\[([^\]]+)\]/.exec(l)).find(m => m && UCS_DO_MOCK.includes(m[1]));
    assert.equal(visitada && visitada[1], ultima, r.registo.join('\n'));
    assert.equal(r.medicoes.filter(m => m.prontaEm !== null).length, UCS_DO_MOCK.length, r.registo.join('\n'));
});
