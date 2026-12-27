'use strict';
// R364: a pausa entre rondas de `processarTodasSequencialmente` era um `setTimeout` fixo de 1500 ms,
// por isso podia passar do limite global (até 1500 ms depois de o tempo acabar). A decisão é agora pura.
const test = require('node:test');
const assert = require('node:assert/strict');
const { pausaEntreRondas, pausaDaRonda, INTERVALO_RONDA_MS } = require('../src/pausaEntreRondas');

test('o intervalo por omissão continua a ser 1500 ms (a velocidade em produção não muda)', () => {
    assert.equal(INTERVALO_RONDA_MS, 1500);
    assert.equal(pausaEntreRondas(60_000), 1500);
});

test('com menos tempo do que o intervalo, a pausa só dura o que resta', () => {
    assert.equal(pausaEntreRondas(400), 400);
    assert.equal(pausaEntreRondas(1500), 1500);
    assert.equal(pausaEntreRondas(1501), 1500);
});

test('sem tempo (zero ou negativo) não há pausa', () => {
    assert.equal(pausaEntreRondas(0), 0);
    assert.equal(pausaEntreRondas(-50), 0);
});

test('valores que não são números finitos não geram pausa nem NaN', () => {
    assert.equal(pausaEntreRondas(NaN), 0);
    assert.equal(pausaEntreRondas(/** @type {any} */ (undefined)), 0); // de propósito: entrada fora do tipo
    assert.equal(pausaEntreRondas(Infinity), 1500);
});

test('um intervalo próprio é respeitado, e um intervalo inválido cai no por omissão', () => {
    assert.equal(pausaEntreRondas(10_000, 200), 200);
    assert.equal(pausaEntreRondas(10_000, -5), 1500);
    assert.equal(pausaEntreRondas(10_000, NaN), 1500);
});

test('551: na abertura a pausa é a que o servidor pedir: nenhuma se responde bem; fora dela só alonga a de sempre', () => {
    const naAbertura = { restanteMs: 60_000, agoraMs: 1_000_000, alvoMs: 1_000_000 };
    assert.equal(pausaDaRonda({ ...naAbertura, ritmoMs: 0 }), 0);
    assert.equal(pausaDaRonda({ ...naAbertura, ritmoMs: 800 }), 800);
    assert.equal(pausaDaRonda({ ...naAbertura, restanteMs: 300, ritmoMs: 800 }), 300);
    assert.equal(pausaDaRonda({ restanteMs: 60_000, ritmoMs: 0 }), 1500);
    assert.equal(pausaDaRonda({ restanteMs: 60_000, ritmoMs: 2000 }), 2000);
});
