'use strict';
/**
 * R546 (D470): há coisas no Playwright sem limite de tempo (`count()`, `evaluate()`, `allInnerTexts()`): com um pedido que o servidor aceita e nunca
 * responde, ficavam à espera para sempre e o bot parava com elas, mesmo com o site já bom. Aqui espera-se por elas com um limite.
 */
const PRESO = 'PRESO';

/** @param {string} oque @param {number} ms */
const erroDePreso = (oque, ms) => Object.assign(new Error(`${oque}: tempo limite de ${Math.round(ms / 1000)} s sem resposta`), { code: PRESO });
/** @param {unknown} erro */
const ficouPreso = erro => /** @type {any} */ (erro)?.code === PRESO;

/**
 * Espera por uma promessa, no máximo `ms`. A promessa não se cancela: quem chama tem de fechar a página em que ela estava.
 * @template T @param {Promise<T>} promessa @param {number} ms @param {string} oque @returns {Promise<T>}
 */
function comLimite(promessa, ms, oque) {
    /** @type {ReturnType<typeof setTimeout>} */
    let relogio;
    return Promise.race([promessa, new Promise((_, recusar) => { relogio = setTimeout(() => recusar(erroDePreso(oque, ms)), ms); })])
        .finally(() => clearTimeout(relogio));
}

/**
 * Espera por um passo comprido enquanto ele der sinais de vida (um pedido, uma resposta, uma linha do registo). Sem nenhum durante `paradoMs`, desiste dele.
 * @template T @param {Promise<T>} promessa
 * @param {{ paradoMs: number, ultimoSinal: () => number, oque: string, agora?: () => number, cadaMs?: number }} opcoes
 * @returns {Promise<T>}
 */
function comVigia(promessa, { paradoMs, ultimoSinal, oque, agora = Date.now, cadaMs = 500 }) {
    /** @type {ReturnType<typeof setInterval>} */
    let vigia;
    const inicio = agora();
    return Promise.race([promessa, new Promise((_, recusar) => {
        vigia = setInterval(() => { if (agora() - Math.max(inicio, ultimoSinal()) >= paradoMs) recusar(erroDePreso(oque, paradoMs)); }, cadaMs);
    })]).finally(() => clearInterval(vigia));
}

module.exports = { comLimite, comVigia, ficouPreso };
