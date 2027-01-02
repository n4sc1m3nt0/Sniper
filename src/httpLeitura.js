'use strict';
/**
 * A lista de inscrições e a página de uma cadeira pelo motor em raw HTTP (D546): os mesmos passos do Playwright, lidos do HTML do servidor.
 * As turmas, as vagas e as datas leem-se com os leitores que já existiam (`turmasDaPagina.js`, `datasLista.js`).
 */
const { textoDe } = require('./datasLista');
const { lerTurmasDaPagina } = require('./turmasDaPagina');
const { escolherLinhaDaUC } = require('./nucleo');
const { exigirSessao } = require('./httpTransporte');

/** @typedef {ReturnType<typeof import('./httpTransporte').criarTransporte>} Transporte */
/** @typedef {import('./httpTransporte').Resposta} Resposta */

/** As ligações com este texto, tal e qual, sem repetir endereços. @param {string} html @param {string} texto @returns {string[]} */
function ligacoesCom(html, texto) {
    const destinos = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].filter(([, , dentro]) => textoDe(dentro) === texto)
        .map(([, atributos]) => textoDe(/\shref\s*=\s*"([^"]*)"/i.exec(atributos)?.[1] ?? ''));
    return [...new Set(destinos.filter(d => d && !/^(?:#|javascript:)/i.test(d)))];
}

/** As cadeiras da lista: as células de cada linha com uma só ligação «Inscrições», e para onde ela vai. @param {string} html */
function linhasDaLista(html) {
    return [...html.matchAll(/<tr\b[^>]*>((?:(?!<tr\b)[\s\S])*?)<\/tr>/gi)].flatMap(([, dentro]) => {
        const destinos = ligacoesCom(dentro, 'Inscrições');
        return destinos.length === 1 ? [{ celulas: [...dentro.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c => textoDe(c[1])), destino: destinos[0] }] : [];
    });
}

/** O filtro «Período Letivo», quando não está em «Todos»: o que enviar para o mudar. @param {string} html */
function mudarParaTodos(html) {
    for (const [, abertura, dentro] of html.matchAll(/(<form\b[^>]*>)([\s\S]*?)<\/form>/gi)) {
        const filtro = /<select\b[^>]*\sname="(periodoLectivo)"[^>]*>([\s\S]*?)<\/select>/i.exec(dentro);
        if (!filtro) continue;
        const opcoes = [...filtro[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)].map(([, a, t]) => ({ valor: /\svalue="([^"]*)"/i.exec(a)?.[1] ?? '', escolhida: /\sselected\b/i.test(a), texto: textoDe(t) }));
        const todos = opcoes.find(o => o.texto === 'Todos');
        const atual = opcoes.find(o => o.escolhida) ?? opcoes[0];
        const destino = /\saction="([^"]*)"/i.exec(abertura)?.[1];
        return todos && destino && atual !== todos ? { destino: textoDe(destino), campos: /** @type {[string, string][]} */ ([[filtro[1], todos.valor]]) } : null;
    }
    return null;
}

/** @param {Transporte} transporte @param {Resposta} pagina @param {string} texto */
async function seguir(transporte, pagina, texto) {
    const destinos = ligacoesCom(pagina.html, texto);
    if (destinos.length !== 1) throw new Error(`a página ${pagina.caminho} tem ${destinos.length} ligações «${texto}», e esperava-se uma`);
    return exigirSessao(await transporte.abrir(new URL(destinos[0], pagina.url).href));
}

/** Da página inicial até à lista, pelo menu. @param {Transporte} transporte @param {Resposta} inicio @returns {Promise<Resposta>} */
async function abrirLista(transporte, inicio) {
    const lista = await seguir(transporte, await seguir(transporte, inicio, 'Inscrições em Turmas'), 'Selecionar');
    const filtro = mudarParaTodos(lista.html);
    return filtro ? exigirSessao(await transporte.enviarFormulario(new URL(filtro.destino, lista.url).href, filtro.campos)) : lista;
}

/**
 * Abre a página de uma cadeira a partir da lista, ou `null` se ela não estiver lá (ou se o nome servir a mais do que uma).
 * @param {Transporte} transporte @param {Resposta} lista @param {{ nome: string, codigo?: string }} uc
 */
async function abrirCadeira(transporte, lista, uc) {
    const linhas = linhasDaLista(lista.html);
    const qual = escolherLinhaDaUC(linhas.map(l => l.celulas), uc);
    if (qual < 0) return null;
    const pagina = exigirSessao(await transporte.abrir(new URL(linhas[qual].destino, lista.url).href));
    return { pagina, ...lerTurmasDaPagina(pagina.html) };
}

module.exports = { ligacoesCom, linhasDaLista, mudarParaTodos, abrirLista, abrirCadeira };
