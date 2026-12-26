'use strict';
/**
 * R526 (item 9): o disparo calibrado. Puro.
 * - `melhorSincronizacao`: das sincronizações do relógio do servidor (`sincronizarRelogioServidor`), a de menor incerteza (a largura do intervalo
 *   em que o segundo do servidor mudou, ~um RTT: já inclui a latência da rede deste computador); num empate, a mais recente.
 *   R545: só entram as que concordam com a última medida. Se o relógio do computador foi acertado entretanto, uma medida antiga e «mais certa»
 *   punha as rondas a começar segundos depois de H.
 * - `janelaAntesMs`: quanto antes de H começam as rondas. 3 s por omissão (B3); com uma incerteza maior, 2× a incerteza mais 1 s; nunca mais
 *   de 10 s. Começar mais cedo só faz mais leituras antes de H: o «Gravar» só aparece quando o site abre.
 */
const { JANELA_ANTES_MS } = require('./pausaEntreRondas');

const JANELA_MAXIMA_MS = 10_000;
/** O que o relógio de um computador anda sozinho em dias de espera; além disto (e das incertezas) a medida é de antes de um acerto. */
const DERIVA_ACEITE_MS = 500;

/** @param {{ sincronizado: boolean, offsetMs: number, incertezaMs?: number }[]} sincronizacoes */
function melhorSincronizacao(sincronizacoes) {
    let melhor = /** @type {{ sincronizado: boolean, offsetMs: number, incertezaMs?: number } | null} */ (null);
    const validas = (sincronizacoes ?? []).filter(s => s?.sincronizado && Number.isFinite(s.offsetMs));
    const ultima = validas[validas.length - 1];
    for (const s of validas) {
        if (Math.abs(s.offsetMs - ultima.offsetMs) > (s.incertezaMs || 0) + (ultima.incertezaMs || 0) + DERIVA_ACEITE_MS) continue;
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
