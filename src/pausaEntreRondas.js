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
 * de certeza abertas também); na janela da abertura, a que o servidor pedir (nenhuma, se responder bem); fora dela, a de sempre. Nunca passa do que falta até ao limite global.
 * @param {{ restanteMs: number, agoraMs?: number, alvoMs?: number, houveAbertas?: boolean, janelaAntesMs?: number, ritmoMs?: number }} pedido `ritmoMs` (R551): o que o servidor aguenta, do `ritmo.js`; sem ele, os 200 ms; `janelaAntesMs` (R526): a janela calibrada `agoraMs` e `alvoMs` na hora do servidor
 * @returns {number}
 */
function pausaDaRonda({ restanteMs, agoraMs = NaN, alvoMs = NaN, houveAbertas = false, janelaAntesMs = JANELA_ANTES_MS, ritmoMs }) {
    if (houveAbertas) return 0;
    const antes = Number.isFinite(janelaAntesMs) && janelaAntesMs > 0 ? janelaAntesMs : JANELA_ANTES_MS;
    const naJanela = Number.isFinite(alvoMs) && Number.isFinite(agoraMs) && agoraMs >= alvoMs - antes && agoraMs <= alvoMs + JANELA_DEPOIS_MS;
    if (!naJanela) return pausaEntreRondas(restanteMs, Math.max(INTERVALO_RONDA_MS, ritmoMs ?? 0));
    return ritmoMs === 0 ? 0 : pausaEntreRondas(restanteMs, ritmoMs ?? PAUSA_NA_ABERTURA_MS);
}

/** R546: a esta distância da hora H, a pausa entre tentativas de entrar no site é sempre curta. */
const PERTO_DA_HORA_MS = 30_000;

/**
 * R546: a pausa entre duas tentativas de entrar no site ao arrancar: cresce até 15 s, mas acorda antes da hora H e, à volta dela, é de 1 s.
 * @param {{ tentativa: number, faltaMs?: number }} pedido `faltaMs`: o que falta para a hora H, na hora do servidor (sem alvo, omite-se)
 * @returns {number}
 */
function pausaDoArranque({ tentativa, faltaMs = NaN }) {
    const pausa = Math.min(15_000, 1000 * 2 ** (tentativa - 1));
    if (faltaMs > PERTO_DA_HORA_MS) return Math.min(pausa, faltaMs - PERTO_DA_HORA_MS + 1000);
    return faltaMs >= -JANELA_DEPOIS_MS ? 1000 : pausa;
}

module.exports = { pausaEntreRondas, pausaDaRonda, pausaDoArranque, INTERVALO_RONDA_MS, PAUSA_NA_ABERTURA_MS, JANELA_ANTES_MS, JANELA_DEPOIS_MS };
