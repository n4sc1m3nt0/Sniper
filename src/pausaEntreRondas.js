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

/** Beta B3 (decisão 2, R440): a janela da abertura, de H-3 s a H+60 s, e a pausa curta dentro dela. */
const PAUSA_NA_ABERTURA_MS = 200;
const JANELA_ANTES_MS = 3000;
const JANELA_DEPOIS_MS = 60_000;

/**
 * A pausa depois de uma volta completa. Sem pausa se a volta encontrou inscrições abertas (as outras UCs da abertura estão quase
 * de certeza abertas também); 200 ms na janela da abertura; fora dela, a de sempre. Nunca passa do que falta até ao limite global.
 * @param {{ restanteMs: number, agoraMs?: number, alvoMs?: number, houveAbertas?: boolean, janelaAntesMs?: number }} pedido `janelaAntesMs` (R526): a janela calibrada `agoraMs` e `alvoMs` na hora do servidor
 * @returns {number}
 */
function pausaDaRonda({ restanteMs, agoraMs = NaN, alvoMs = NaN, houveAbertas = false, janelaAntesMs = JANELA_ANTES_MS }) {
    if (houveAbertas) return 0;
    const antes = Number.isFinite(janelaAntesMs) && janelaAntesMs > 0 ? janelaAntesMs : JANELA_ANTES_MS;
    const naJanela = Number.isFinite(alvoMs) && Number.isFinite(agoraMs) && agoraMs >= alvoMs - antes && agoraMs <= alvoMs + JANELA_DEPOIS_MS;
    return pausaEntreRondas(restanteMs, naJanela ? PAUSA_NA_ABERTURA_MS : INTERVALO_RONDA_MS);
}

module.exports = { pausaEntreRondas, pausaDaRonda, INTERVALO_RONDA_MS, PAUSA_NA_ABERTURA_MS, JANELA_ANTES_MS, JANELA_DEPOIS_MS };
