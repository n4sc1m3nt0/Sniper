'use strict';
// P5c-3a (C3.11, D270, D272): quem compara a config confirmada com a leitura da plataforma e guarda o resultado para a prontidão.
// A config só «bate» se todas as UCs e todas as turmas (escolhidas e alternativas) que nomeia ainda existem na leitura completa mais recente.
const test = require('node:test');
const assert = require('node:assert/strict');
const { compararConfigComRetrato } = require('../src/propostaVsRetrato');
const { registarMedidaDaProposta, medidasParaEntradas } = require('../src/prontidaoEstado');
const { medirProposta } = require('../src/ler-plataforma-cli');

const turma = (/** @type {string} */ codigo) => ({ codigo, horario: null, eventos: [] });
const uc = (/** @type {string} */ nome, /** @type {string[]} */ codigos, pagina = true) => ({ codigo: nome.slice(0, 3), nome, regime: 'x', inicio: null, fim: null, pagina, turmas: codigos.map(turma) });
const retrato = { ucs: [uc('Cálculo', ['T1', 'TP1', 'TP2']), uc('Física', ['TP1', 'TP2'])] };
const config = { unidadesCurriculares: [{ nome: 'Cálculo', perfis: { T: ['T1'], TP: ['TP1', 'TP2'] } }, { nome: 'Física', opcoes: ['TP1'] }] };

test('bate quando todas as UCs e todas as turmas da config existem na leitura', () => {
    assert.deepEqual(compararConfigComRetrato(config, retrato), { bate: true, motivos: [] });
});

test('não bate quando uma turma (mesmo uma alternativa) já não existe, e diz qual', () => {
    const r = compararConfigComRetrato({ unidadesCurriculares: [{ nome: 'Física', opcoes: ['TP1', 'TP9'] }] }, retrato);
    assert.equal(r.bate, false);
    assert.match(r.motivos.join(' '), /Física.*TP9/);
});

test('uma turma em falta numa lista de perfis, mesmo não sendo a primeira, também não bate', () => {
    const r = compararConfigComRetrato({ unidadesCurriculares: [{ nome: 'Cálculo', perfis: { T: ['T1'], TP: ['TP1', 'TP9'] } }] }, retrato);
    assert.equal(r.bate, false);
    assert.match(r.motivos.join(' '), /TP9/);
    assert.equal(compararConfigComRetrato({ unidadesCurriculares: [{ nome: 'Cálculo', perfis: { T: ['T1'], TP: ['TP1', 'TP2'] } }] }, retrato).bate, true);
});

test('não bate quando uma UC da config já não aparece na leitura', () => {
    const r = compararConfigComRetrato({ unidadesCurriculares: [{ nome: 'Química', opcoes: ['TP1'] }] }, retrato);
    assert.equal(r.bate, false);
    assert.match(r.motivos.join(' '), /Química/);
});

test('o nome da UC compara-se sem maiúsculas nem espaços à volta', () => {
    assert.equal(compararConfigComRetrato({ unidadesCurriculares: [{ nome: '  cálculo ', opcoes: ['T1'] }] }, retrato).bate, true);
});

test('uma UC cuja página não foi lida não se pode julgar: fica por ver (null), a não ser que outra já falhe', () => {
    const lido = { ucs: [uc('Cálculo', [], false), uc('Física', ['TP1'])] };
    assert.equal(compararConfigComRetrato({ unidadesCurriculares: [{ nome: 'Cálculo', opcoes: ['T1'] }] }, lido).bate, null);
    assert.equal(compararConfigComRetrato({ unidadesCurriculares: [{ nome: 'Cálculo', opcoes: ['T1'] }, { nome: 'Física', opcoes: ['XX'] }] }, lido).bate, false);
});

test('sem config legível ou sem UCs, ou sem leitura, não há comparação (null)', () => {
    for (const c of [null, undefined, {}, { unidadesCurriculares: [] }, { unidadesCurriculares: 'x' }]) assert.equal(compararConfigComRetrato(/** @type {any} */ (c), retrato).bate, null);
    assert.equal(compararConfigComRetrato(config, /** @type {any} */ (null)).bate, null);
});

test('registarMedidaDaProposta guarda só {bate}; null não guarda; mock não guarda; falha só avisa', () => {
    const guardadas = [];
    assert.equal(registarMedidaDaProposta(true, { env: {}, guardar: (k, d) => guardadas.push([k, d]) }), true);
    assert.deepEqual(guardadas, [['proposta', { bate: true }]]);
    const chamadas = [];
    assert.equal(registarMedidaDaProposta(null, { env: {}, guardar: k => chamadas.push(k), log: l => chamadas.push(l) }), false);
    assert.equal(registarMedidaDaProposta(false, { env: { MOCK_BASE_URL: 'http://x' }, guardar: k => chamadas.push(k), log: l => chamadas.push(l) }), false);
    assert.deepEqual(chamadas, [], 'nem null nem o mock chegam a guardar');
    const avisos = [];
    assert.equal(registarMedidaDaProposta(false, { env: {}, guardar: () => { throw new Error('disco cheio'); }, log: l => avisos.push(l) }), false);
    assert.match(avisos.join(' '), /disco cheio/);
});

test('a medida guardada chega à vista da prontidão', () => {
    const agora = new Date('2026-12-06T10:00:00.000Z');
    const entradas = medidasParaEntradas({ proposta: { bate: false, medidoEm: agora.toISOString() } }, { agora });
    assert.deepEqual(entradas.proposta, { bate: false });
});

test('medirProposta: só com leitura completa; lê a config em uso; guarda; e escreve uma linha', () => {
    const guardadas = [], linhas = [];
    const base = { lerConfig: () => config, registar: (/** @type {boolean | null} */ b) => { guardadas.push(b); return true; }, log: (/** @type {string} */ l) => linhas.push(l) };
    assert.equal(medirProposta({ estado: 'completo', retrato }, base), true);
    assert.deepEqual(guardadas, [true]);
    assert.match(linhas.join('\n'), /bate/);

    guardadas.length = 0;
    assert.equal(medirProposta({ estado: 'parcial', retrato }, base), null, 'leitura incompleta: não se compara');
    assert.equal(medirProposta({ estado: 'completo', retrato: null }, base), null);
    assert.deepEqual(guardadas, []);

    linhas.length = 0;
    assert.equal(medirProposta({ estado: 'completo', retrato }, { ...base, lerConfig: () => { throw new Error('sem config'); } }), null, 'config ilegível: por ver, sem lançar');
    assert.match(linhas.join('\n'), /sem config/);
    assert.deepEqual(guardadas, []);

    assert.equal(medirProposta({ estado: 'completo', retrato }, { ...base, lerConfig: () => ({ unidadesCurriculares: [{ nome: 'Física', opcoes: ['TP9'] }] }) }), false);
    assert.deepEqual(guardadas, [false]);
});
