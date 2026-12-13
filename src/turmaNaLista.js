'use strict';
/**
 * Ronda 362: procura, no texto da lista de inscrições, o código da turma de um perfil (tipo: TP, PL, ...).
 * Estava inline em `inscrever.js` com um `RegExp` montado a partir do perfil sem escape; aqui compara-se
 * texto, sem `RegExp` dependente do perfil.
 */

/**
 * @param {string} naLista texto da lista de inscrições da UC
 * @param {string} perfil tipo de turma (ex.: «PL»)
 * @returns {string | undefined} o primeiro código «<perfil><número>» da lista, ou `undefined`
 */
function codigoDoPerfilNaLista(naLista, perfil) {
    return (String(naLista).match(/[A-Z]+\d+/g) || []).find(c => c.startsWith(perfil) && /^\d+$/.test(c.slice(perfil.length)));
}

module.exports = { codigoDoPerfilNaLista };
