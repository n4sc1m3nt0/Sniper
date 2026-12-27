'use strict';
// R557 (D483): o `inscrever` inteiro, em simulação, contra o site simulado. A 1.ª turma da segunda UC está cheia e a 2.ª choca com o que já ficou: fica a 3.ª.
const test = require('node:test');
const assert = require('node:assert/strict');
const { correrUmaVez, UCS_DO_MOCK } = require('../src/medir-abertura');
const { chromiumInstalado } = require('./ajudas/browsers');

const [AM1, ED] = ['Análise Matemática I', 'Estruturas Discretas'];
// Já abertas à chegada: assim a 1.ª UC é sempre a primeira. Se abrissem a meio de uma volta, a 2.ª podia ficar pronta antes (e aí adiava a TP3, em vez de a saltar).
const correr = (/** @type {any} */ maisConfig) => correrUmaVez({ atrasoMs: 1, limiteMs: 45_000, ucs: [AM1, ED], porUC: { [ED]: { opcoes: ['TP2', 'TP3', 'TP1'] } }, maisConfig });

test('557: à hora, o plano B que choca com a turma que já ficou é saltado e fica o seguinte; sem choques conhecidos, tudo como antes', { timeout: 120_000 }, async t => {
    if (!chromiumInstalado()) { t.skip('sem o Chromium do Playwright nesta máquina'); return; }
    assert.ok(UCS_DO_MOCK.includes(ED));
    const [com, sem] = await Promise.all([correr({ choques: { [`${AM1}|TP1`]: [`${ED}|TP3`] } }), correr({})]);
    const [a, b] = [com.registo.join('\n'), sem.registo.join('\n')];
    assert.match(a, /\[Estruturas Discretas\] Salto a TP3: choca com Análise Matemática I TP1\./);
    assert.match(a, /\[Estruturas Discretas\] A tentar a turma TP1/);
    assert.doesNotMatch(a, /\[Estruturas Discretas\] A tentar a turma TP3/);
    assert.match(b, /\[Estruturas Discretas\] A tentar a turma TP3/);
    assert.doesNotMatch(b, /Salto a/);
    for (const r of [com, sem]) for (const m of r.medicoes) assert.ok(m.prontaEm !== null, `${m.uc} não ficou pronta`);
});
