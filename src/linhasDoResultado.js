'use strict';
/**
 * Ronda 363: o texto das linhas do push «Resultado das inscrições». Estava escrito duas vezes em
 * `inscrever.js` (`notificar` e `notificarSemAguardar`); aqui é puro e só formata.
 */

/**
 * @param {Array<{ uc: string, turma?: string | null, sucesso: boolean, simulado?: boolean, motivo?: string }>} resultados
 * @returns {string[]} uma linha por resultado, pela mesma ordem
 */
function linhasDoResultado(resultados) {
    return resultados.map(r =>
        `${r.uc}: ${r.sucesso ? `OK (${r.turma}${r.simulado ? ', simulado' : ''})` : `FALHOU (${r.motivo})`}`
    );
}

module.exports = { linhasDoResultado };
