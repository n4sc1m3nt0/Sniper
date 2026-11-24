const test = require('node:test');
const assert = require('node:assert/strict');
const { referenciaFixture } = require('../src/deriva');

test('associa cada fixture conhecida a uma classificação estrutural', () => {
    assert.equal(referenciaFixture('Análise Matemática I').estado, 'inscricoes_abertas');
    assert.equal(referenciaFixture('Análise Matemática II').estado, 'desconhecido');
    assert.equal(referenciaFixture('UC sem captura'), null);
});
