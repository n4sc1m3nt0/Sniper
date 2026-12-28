'use strict';
/**
 * Ronda 362: procura, no texto da lista de inscrições, o código da turma de um perfil (tipo: TP, PL, ...).
 * Estava inline em `inscrever.js` com um `RegExp` montado a partir do perfil sem escape; aqui compara-se
 * texto, sem `RegExp` dependente do perfil.
 */

const { tipoTurma } = require('./horarios');

/**
 * @param {string} naLista texto da lista de inscrições da UC
 * @param {string} perfil tipo de turma (ex.: «PL»)
 * @param {string[]} [opcoes] R565: as turmas pedidas deste tipo; o código delas pode não dizer o tipo
 * @returns {string | undefined} a turma deste tipo que a lista mostra, ou `undefined`
 */
function codigoDoPerfilNaLista(naLista, perfil, opcoes = []) {
    const codigos = codigosNoTexto(naLista, opcoes);
    return codigos.find(c => opcoes.includes(c)) ?? codigos.find(c => tipoTurma(c) === perfil);
}

/**
 * Beta D6 (decisão 17): o tipo de uma turma são letras maiúsculas, às vezes vários tipos juntos por «/» (o «T/TP» da fixture real 08); o código é
 * o tipo seguido do número. Um só formato para os perfis (`config.js`), o iA (`proposta.js`), o assistente (`configurar.js`) e a lista.
 */
const TIPO_DE_TURMA = /^[A-Z]+(?:\/[A-Z]+)*$/;

/** Um código sozinho: o tipo, com ou sem número («T», «TP 1», «PL1.2», «TP1A», «Lab1»). */
const SO_UM_CODIGO = /^(?!N\/A$)[A-Z]{1,4}(?:\/[A-Z]{1,4})*(?:[ .-]?\d+(?:\.\d+)?[A-Za-z]?)?$|^\p{L}{1,10}[ .-]?\d{1,3}[A-Za-z]?$/u;
const CODIGO_NO_MEIO = /[A-Z]+(?:\/[A-Z]+)*\d+(?:\.\d+|[A-Za-z](?![\p{L}\d]))?/gu;

/**
 * Os códigos de turma de um texto, inteiros: «T/TP1» lê-se «T/TP1» e nunca «TP1» (antes da D6 lia-se «TP1»).
 * R565 (D496): a coluna «Turmas» é só códigos, separados por « e »: lê-se cada um como está. Num texto com mais coisas procuram-se primeiro os
 * que se conhecem e depois os que têm letras e um número.
 * @param {unknown} texto
 * @param {string[]} [conhecidos]
 * @returns {string[]}
 */
function codigosNoTexto(texto, conhecidos = []) {
    let resto = String(texto ?? '').replace(/\s+/g, ' ').trim();
    const partes = resto.split(/ e |\s*[,;]\s*/).map(p => p.trim());
    if (partes.every(p => SO_UM_CODIGO.test(p) || conhecidos.includes(p))) return partes;
    /** @type {{ i: number, codigo: string }[]} */
    const achados = [];
    for (const codigo of [...new Set(conhecidos)].sort((a, b) => b.length - a.length)) {
        const literal = codigo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        resto = resto.replace(new RegExp(`(?<![\\p{L}\\d/])${literal}(?![\\p{L}\\d/]|[.-]\\d)`, 'gu'), (tudo, i) => { achados.push({ i, codigo }); return ' '.repeat(tudo.length); });
    }
    for (const m of resto.matchAll(CODIGO_NO_MEIO)) achados.push({ i: m.index, codigo: m[0] });
    return achados.sort((a, b) => a.i - b.i).map(a => a.codigo);
}

/**
 * R565 (D497): a lista mostra esta turma? Compara códigos inteiros: «PL1» não é «PL1.2», «TP1» não é «T/TP1», e a turma «E» não é o « e » que separa duas.
 * Uma confirmação a mais dava por inscrito quem não está.
 * @param {string} codigo @param {string | null | undefined} naLista
 */
function listaMostraTurma(codigo, naLista) {
    const alvo = codigo.trim().toUpperCase();
    return codigosNoTexto(naLista, [codigo.trim()]).some(c => c.toUpperCase() === alvo);
}

/**
 * R546: antes de gravar outra vez nesta UC é preciso ler o que a lista mostra dela (uma recusa pode vir depois de o servidor ter guardado).
 * @param {any} ciclo @param {string} nomeUc
 */
function exigirLeitura(ciclo, nomeUc) {
    ciclo.leiturasPrimeira?.delete(nomeUc);
    if (ciclo.leituraObrigatoria !== true) ciclo.leituraObrigatoria = (ciclo.leituraObrigatoria ?? new Set()).add(nomeUc); // `true`: já é obrigatória para todas
}

module.exports = { listaMostraTurma, codigoDoPerfilNaLista, codigosNoTexto, TIPO_DE_TURMA, exigirLeitura };
