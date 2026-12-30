const test = require('node:test');
const assert = require('node:assert/strict');
const { faltamPorExtenso } = require('../src/agendar');

// R594 (D533): com a abertura a semanas, o registo dizia «Faltam 64800.0 minutos».
test('594: a mais de um dia, o registo diz os dias e as horas', () => {
    const MIN = 60_000, HORA = 60 * MIN, DIA = 24 * HORA;
    assert.equal(faltamPorExtenso(45 * DIA + 4 * HORA + 12 * MIN), 'Faltam 45 dias e 4:12 h. A verificar de novo em 30s...');
    assert.equal(faltamPorExtenso(DIA + 5 * MIN), 'Falta 1 dia e 0:05 h. A verificar de novo em 30s...');
    assert.equal(faltamPorExtenso(DIA - MIN), 'Faltam 1439.0 minutos. A verificar de novo em 30s...');
    assert.equal(faltamPorExtenso(163.3 * MIN), 'Faltam 163.3 minutos. A verificar de novo em 30s...');
});
