'use strict';
// R551 (D479): o `inscrever` inteiro, em simulação, contra um simulador que recusa pedidos a mais: abranda, cumpre o que ele pede e acaba por ficar com as turmas.
const test = require('node:test');
const assert = require('node:assert/strict');
const { correrUmaVez, UCS_DO_MOCK } = require('../src/medir-abertura');
const { chromiumInstalado } = require('./ajudas/browsers');
const SEM_CHROMIUM = 'sem o Chromium do Playwright nesta máquina';

test('551: com um limite no servidor o sniper abranda, não insiste durante o prazo e prepara todas as turmas', { timeout: 90_000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const r = await correrUmaVez({ atrasoMs: 5000, ucs: UCS_DO_MOCK, limiteMs: 60_000, doMock: { MOCK_LIMITE_POR_SEGUNDO: '6', MOCK_RETRY_AFTER: '1' } });
    const registo = r.registo.join('\n');
    assert.match(registo, /demasiados pedidos \(HTTP 429\)/, 'o ensaio não chegou ao limite');
    for (const m of r.medicoes) assert.ok(m.prontaEm !== null, `${m.uc} não ficou pronta:\n${registo.slice(-2500)}`);
    const recusas = r.doServidor.filter(l => /\[mock\] 429/.test(l)).length;
    const pedidos = r.doServidor.filter(l => /\[mock\] (GET|POST) /.test(l)).length;
    assert.ok(recusas <= 12 && recusas < pedidos / 4, `${recusas} recusas em ${pedidos} pedidos: insistiu`);
});

test('551: com o servidor bem não há recusas nem pausas pedidas', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const r = await correrUmaVez({ atrasoMs: 5000, ucs: [UCS_DO_MOCK[0]] });
    assert.ok(r.medicoes[0].prontaEm !== null);
    assert.doesNotMatch(r.registo.join('\n'), /HTTP 429|pediu uma pausa/); // só «429» apanhava uma hora acabada em .429Z (R554)
    assert.equal(r.doServidor.filter(l => /\[mock\] 429/.test(l)).length, 0);
});
