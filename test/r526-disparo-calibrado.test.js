'use strict';
// R526 (item 9): o disparo calibrado. Das sincronizações do relógio que o agendador já faz (no arranque e em cada ponto de controlo), usa-se a de
// menor incerteza (a mais recente, num empate); a janela antes de H (quando as rondas começam) cresce com essa incerteza: nunca menos de 3 s,
// nunca mais de 10 s. Só muda quando se começa a ler; o caminho da gravação é o mesmo.
const test = require('node:test');
const assert = require('node:assert/strict');
const { melhorSincronizacao, janelaAntesMs } = require('../src/calibracao');
const { envDoCiclo } = require('../src/ciclos');
const { pausaDaRonda, JANELA_ANTES_MS, PAUSA_NA_ABERTURA_MS, INTERVALO_RONDA_MS } = require('../src/pausaEntreRondas');

test('526: a melhor sincronização: a de menor incerteza; num empate, a mais recente; as falhadas não contam', () => {
    const s = (/** @type {number} */ offsetMs, /** @type {number} */ incertezaMs, sincronizado = true) => ({ sincronizado, offsetMs, incertezaMs });
    assert.deepEqual(melhorSincronizacao([s(100, 80), s(40, 20), s(60, 50)]), s(40, 20));
    assert.deepEqual(melhorSincronizacao([s(40, 20), s(45, 20)]), s(45, 20));
    assert.deepEqual(melhorSincronizacao([s(1, 5, false), s(40, 20)]), s(40, 20));
    assert.equal(melhorSincronizacao([s(1, 5, false)]), null);
    assert.equal(melhorSincronizacao([]), null);
});

test('526: a janela antes de H: 3 s por omissão, 2× a incerteza mais 1 s quando passa disso, no máximo 10 s', () => {
    assert.equal(janelaAntesMs(NaN), JANELA_ANTES_MS);
    assert.equal(janelaAntesMs(200), JANELA_ANTES_MS);
    assert.equal(janelaAntesMs(1500), 4000);
    assert.equal(janelaAntesMs(60_000), 10_000);
});

test('526: o ambiente do ciclo leva a incerteza; a pausa da ronda usa a janela dada', () => {
    assert.equal(envDoCiclo({ alvo: new Date(0), ucs: null, offsetServidorMs: 5, incertezaMs: 120 }).INFORESTUDANTE_INCERTEZA_MS, '120');
    assert.equal(envDoCiclo({ alvo: new Date(0), ucs: null, offsetServidorMs: 5 }).INFORESTUDANTE_INCERTEZA_MS, undefined);
    const alvoMs = 100_000;
    assert.equal(pausaDaRonda({ restanteMs: 1e9, agoraMs: alvoMs - 5000, alvoMs }), INTERVALO_RONDA_MS, 'fora da janela de 3 s');
    assert.equal(pausaDaRonda({ restanteMs: 1e9, agoraMs: alvoMs - 5000, alvoMs, janelaAntesMs: 6000 }), PAUSA_NA_ABERTURA_MS, 'dentro da janela de 6 s');
});

test('526: o agendador guarda as sincronizações e passa a melhor ao inscrever; o inscrever usa a janela calibrada', () => {
    const fs = require('node:fs');
    const agendar = fs.readFileSync(require.resolve('../src/cicloAgendado.js'), 'utf8');
    assert.match(agendar, /sincronizacoes\.push\(redeAtual\)/);
    assert.match(agendar, /melhorSincronizacao\(sincronizacoes\)/);
    const inscrever = fs.readFileSync(require.resolve('../src/inscrever.js'), 'utf8');
    assert.match(inscrever, /janelaAntesMs\(Number\(process\.env\.INFORESTUDANTE_INCERTEZA_MS\)\)/);
    assert.doesNotMatch(inscrever, /alvoWarmup - JANELA_ANTES_MS/);
});
