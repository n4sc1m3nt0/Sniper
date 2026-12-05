'use strict';
/**
 * I5a-2a (R240, D207): escolhe, do config, só as UCs de uma lista (`INFORESTUDANTE_UCS`, uma lista JSON de nomes de UC), para o agendador poder correr um ciclo por abertura
 * (I5a-2b). Sem a variável nada muda. Falha fechado, antes de qualquer browser: lista que não se entende, vazia, com itens que não são texto, com repetidos, ou com um
 * nome que o config não tem. As UCs ficam pela ordem do config (não pela da lista) e o config recebido nunca é alterado.
 */

const VARIAVEL_DAS_UCS = 'INFORESTUDANTE_UCS';

/**
 * @template {{ unidadesCurriculares: { nome: string }[] }} C
 * @param {C} config
 * @param {string | undefined} valor o conteúdo da variável
 * @returns {C}
 */
function selecionarUCs(config, valor) {
    if (valor === undefined || !valor.trim()) return config;
    /** @type {unknown} */
    let lista;
    try { lista = JSON.parse(valor); } catch (_) { throw new Error(`${VARIAVEL_DAS_UCS} não é uma lista JSON de nomes de UC.`); }
    if (!Array.isArray(lista)) throw new Error(`${VARIAVEL_DAS_UCS} não é uma lista JSON de nomes de UC.`);
    if (lista.length === 0) throw new Error(`${VARIAVEL_DAS_UCS} está vazia: sem UCs não há nada a inscrever.`);
    if (lista.some(n => typeof n !== 'string' || !n.trim())) throw new Error(`${VARIAVEL_DAS_UCS} só pode ter nomes de UC (texto não vazio).`);
    if (new Set(lista).size !== lista.length) throw new Error(`${VARIAVEL_DAS_UCS} tem nomes repetidos.`);
    const existentes = new Set(config.unidadesCurriculares.map(uc => uc.nome));
    for (const nome of lista) if (!existentes.has(nome)) throw new Error(`${VARIAVEL_DAS_UCS}: «${nome}» não está no config.json.`);
    const escolhidas = new Set(lista);
    return { ...config, unidadesCurriculares: config.unidadesCurriculares.filter(uc => escolhidas.has(uc.nome)) };
}

module.exports = { selecionarUCs, VARIAVEL_DAS_UCS };
