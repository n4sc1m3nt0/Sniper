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
    return codigosNoTexto(naLista).find(c => c.startsWith(perfil) && /^\d+$/.test(c.slice(perfil.length)));
}

/**
 * Beta D6 (decisão 17): o tipo de uma turma são letras maiúsculas, às vezes vários tipos juntos por «/» (o «T/TP» da fixture real 08); o código é
 * o tipo seguido do número. Um só formato para os perfis (`config.js`), o iA (`proposta.js`), o assistente (`configurar.js`) e a lista.
 */
const TIPO_DE_TURMA = /^[A-Z]+(?:\/[A-Z]+)*$/;

/**
 * Os códigos de turma de um texto, inteiros: «T/TP1» lê-se «T/TP1» e nunca «TP1» (antes da D6 lia-se «TP1»).
 * @param {unknown} texto
 * @returns {string[]}
 */
function codigosNoTexto(texto) {
    return String(texto ?? '').match(/[A-Z]+(?:\/[A-Z]+)*\d+/g) || [];
}

/**
 * R546: antes de gravar outra vez nesta UC é preciso ler o que a lista mostra dela (uma recusa pode vir depois de o servidor ter guardado).
 * @param {any} ciclo @param {string} nomeUc
 */
function exigirLeitura(ciclo, nomeUc) {
    ciclo.leiturasPrimeira?.delete(nomeUc);
    if (ciclo.leituraObrigatoria !== true) ciclo.leituraObrigatoria = (ciclo.leituraObrigatoria ?? new Set()).add(nomeUc); // `true`: já é obrigatória para todas
}

module.exports = { codigoDoPerfilNaLista, codigosNoTexto, TIPO_DE_TURMA, exigirLeitura };
