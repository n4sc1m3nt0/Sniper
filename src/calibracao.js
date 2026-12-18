'use strict';
/**
 * R526 (item 9): o disparo calibrado. Puro.
 * - `melhorSincronizacao`: das sincronizações do relógio do servidor (`sincronizarRelogioServidor`), a de menor incerteza (a largura do intervalo
 *   em que o segundo do servidor mudou, ~um RTT: já inclui a latência da rede deste computador); num empate, a mais recente.
 * - `janelaAntesMs`: quanto antes de H começam as rondas. 3 s por omissão (B3); com uma incerteza maior, 2× a incerteza mais 1 s; nunca mais
 *   de 10 s. Começar mais cedo só faz mais leituras antes de H: o «Gravar» só aparece quando o site abre.
 */
const { JANELA_ANTES_MS } = require('./pausaEntreRondas');

const JANELA_MAXIMA_MS = 10_000;

/** @param {{ sincronizado: boolean, offsetMs: number, incertezaMs?: number }[]} sincronizacoes */
function melhorSincronizacao(sincronizacoes) {
    let melhor = /** @type {{ sincronizado: boolean, offsetMs: number, incertezaMs?: number } | null} */ (null);
    for (const s of sincronizacoes ?? []) {
        if (!s?.sincronizado || !Number.isFinite(s.offsetMs)) continue;
        const incerteza = Number.isFinite(s.incertezaMs) ? /** @type {number} */ (s.incertezaMs) : Infinity;
        const atual = melhor && Number.isFinite(melhor.incertezaMs) ? /** @type {number} */ (melhor.incertezaMs) : Infinity;
        if (!melhor || incerteza <= atual) melhor = s;
    }
    return melhor;
}

/** @param {number} incertezaMs */
function janelaAntesMs(incertezaMs) {
    if (!Number.isFinite(incertezaMs) || incertezaMs < 0) return JANELA_ANTES_MS;
    return Math.min(JANELA_MAXIMA_MS, Math.max(JANELA_ANTES_MS, Math.round(2 * incertezaMs + 1000)));
}

module.exports = { melhorSincronizacao, janelaAntesMs, JANELA_MAXIMA_MS };
