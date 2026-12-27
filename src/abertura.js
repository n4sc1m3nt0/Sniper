'use strict';
/**
 * R554 (D480): chegar à abertura com o pedido certo no instante certo. Puro.
 * No site real a página de uma UC leva mais de 1 s a chegar, e uma volta completa a uma UC quase 2 s. Uma visita que sai mesmo antes de H traz a página
 * ainda fechada e só depois se pede outra: perdia-se até uma volta inteira, e a primeira a abrir podia não ser a mais importante. Quando a visita
 * seguinte já não acabava antes de H, espera-se na lista e pede-se a página no instante em que o site abre.
 */

/** Uma folga sobre a incerteza do relógio: um pedido adiantado custa uma volta, um atrasado só o que se atrasa. */
const FOLGA_MS = 20;
/** Com o relógio mais incerto do que isto não se sabe quando é H: as voltas seguem sem parar, como antes. */
const INCERTEZA_MAXIMA_MS = 400;
/** Uma volta por medir, e o máximo que uma volta medida conta (um servidor muito lento não pode pôr o sniper à espera muito antes de H). */
const VOLTA_POR_OMISSAO_MS = 2000;
const VOLTA_MAXIMA_MS = 5000;

/**
 * Quanto esperar na lista antes da visita seguinte; 0 é ir já.
 * @param {{ faltaMs: number, incertezaMs?: number, voltaMs?: number }} pedido `faltaMs`: o que falta para H, na hora do servidor; `incertezaMs`: a do relógio
 *   (sem ela não se espera); `voltaMs`: quanto levou a última visita a uma UC ainda fechada, ida e volta
 */
function esperaPelaAbertura({ faltaMs, incertezaMs = NaN, voltaMs = NaN }) {
    if (!Number.isFinite(faltaMs) || !Number.isFinite(incertezaMs) || incertezaMs < 0 || incertezaMs > INCERTEZA_MAXIMA_MS) return 0;
    const espera = faltaMs + incertezaMs + FOLGA_MS;
    const volta = Math.min(VOLTA_MAXIMA_MS, voltaMs > 0 ? voltaMs * 1.1 : VOLTA_POR_OMISSAO_MS);
    return espera > 0 && espera < volta ? Math.ceil(espera) : 0;
}

module.exports = { esperaPelaAbertura, FOLGA_MS, INCERTEZA_MAXIMA_MS, VOLTA_POR_OMISSAO_MS, VOLTA_MAXIMA_MS };
