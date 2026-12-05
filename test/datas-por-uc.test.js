'use strict';
// I5a-1 (D207, escolhida pelo dono na R239): o config.json pode dar dia e hora por UC (`diaExecucao` e `horaExecucao` dentro da UC), a herdar do par global quando faltam.
// Esta ronda só fixa o formato, a validação e o leitor puro; o agendador ainda não espera por cada UC, por isso RECUSA um config com datas por UC (nunca as ignora em silêncio).
const test = require('node:test');
const assert = require('node:assert/strict');
const { validarConfig, momentosPorUC } = require('../src/config');
const { calcularAlvo } = require('../src/agendar');

const base = (ucs, extra = {}) => ({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: ucs, ...extra });
const UC = (nome, extra = {}) => ({ nome, opcoes: ['TP1'], ...extra });

test('validarConfig aceita dia e hora por UC (com HH:MM ou HH:MM:SS) e continua a aceitar o config sem eles', () => {
    assert.doesNotThrow(() => validarConfig(base([UC('A'), UC('B', { diaExecucao: '2027-02-16', horaExecucao: '14:00:30' })])));
    assert.doesNotThrow(() => validarConfig(base([UC('A')])));
    assert.doesNotThrow(() => validarConfig(base([UC('A', { horaExecucao: '09:00' })]))); // só a hora: o dia vem do global
});

test('validarConfig recusa um dia ou uma hora por UC mal formados ou impossíveis, e diz de que UC', () => {
    const erro = ucs => { try { validarConfig(base(ucs)); } catch (e) { return String(/** @type {Error} */ (e).message); } return ''; };
    assert.match(erro([UC('A'), UC('B', { diaExecucao: '16/02/2027' })]), /unidadesCurriculares\[1\]\.diaExecucao tem de usar o formato AAAA-MM-DD/);
    assert.match(erro([UC('A', { diaExecucao: '2027-02-30' })]), /unidadesCurriculares\[0\]\.diaExecucao não é uma data válida/);
    assert.match(erro([UC('A', { horaExecucao: '25:00' })]), /unidadesCurriculares\[0\]\.horaExecucao tem de usar o formato HH:MM/);
    assert.match(erro([UC('A', { diaExecucao: 20270216 })]), /unidadesCurriculares\[0\]\.diaExecucao/);
});

test('momentosPorUC: a UC herda o par global; o que a UC tem por cima manda, campo a campo', () => {
    const r = momentosPorUC(base([UC('A'), UC('B', { diaExecucao: '2027-02-16' }), UC('C', { horaExecucao: '09:30' }), UC('D', { diaExecucao: '2027-02-17', horaExecucao: '10:00' })]));
    assert.deepEqual(r, [
        { nome: 'A', dia: '2027-02-15', hora: '11:00', propria: false },
        { nome: 'B', dia: '2027-02-16', hora: '11:00', propria: true },
        { nome: 'C', dia: '2027-02-15', hora: '09:30', propria: true },
        { nome: 'D', dia: '2027-02-17', hora: '10:00', propria: true }
    ]);
});

test('momentosPorUC: sem par global e sem datas próprias o momento fica por definir (null), nunca inventado', () => {
    const r = momentosPorUC({ unidadesCurriculares: [UC('A'), UC('B', { diaExecucao: '2027-02-16', horaExecucao: '10:00' }), UC('C', { diaExecucao: '2027-02-16' })] });
    assert.deepEqual(r, [
        { nome: 'A', dia: null, hora: null, propria: false },
        { nome: 'B', dia: '2027-02-16', hora: '10:00', propria: true },
        { nome: 'C', dia: '2027-02-16', hora: null, propria: true }
    ]);
    assert.deepEqual(momentosPorUC({}), []);
    assert.deepEqual(momentosPorUC(null), []);
});

test('o agendador recusa um config com dia ou hora por UC (ainda não espera por cada UC) em vez de os ignorar', () => {
    for (const extra of [{ diaExecucao: '2027-02-16' }, { horaExecucao: '09:00' }, { diaExecucao: '2027-02-15', horaExecucao: '11:00' }]) {
        assert.throws(() => calcularAlvo(base([UC('A'), UC('B', extra)])), /datas por UC/, JSON.stringify(extra));
    }
    assert.ok(calcularAlvo(base([UC('A'), UC('B')])) instanceof Date, 'sem datas por UC nada muda');
});
