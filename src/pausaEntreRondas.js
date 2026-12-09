'use strict';
/**
 * Pausa entre rondas completas de `processarTodasSequencialmente` (R364). Pura: só decide quanto esperar.
 * Antes era um `setTimeout` fixo de 1500 ms, que podia ultrapassar o limite global em até 1500 ms.
 * A velocidade em produção não muda: com tempo de sobra a pausa continua a ser o intervalo de sempre.
 */
const INTERVALO_RONDA_MS = 1500;

/**
 * @param {number} restanteMs tempo que falta até ao limite global
 * @param {number} [intervaloMs] intervalo pretendido; se não for um número positivo usa o por omissão
 * @returns {number} milissegundos a esperar, nunca negativo e nunca mais do que o que resta
 */
function pausaEntreRondas(restanteMs, intervaloMs = INTERVALO_RONDA_MS) {
    const intervalo = Number.isFinite(intervaloMs) && intervaloMs > 0 ? intervaloMs : INTERVALO_RONDA_MS;
    if (typeof restanteMs !== 'number' || Number.isNaN(restanteMs) || restanteMs <= 0) return 0;
    return Math.min(restanteMs, intervalo);
}

module.exports = { pausaEntreRondas, INTERVALO_RONDA_MS };
