'use strict';
/**
 * R557 (D483): os choques de horário conhecidos de antemão. O iA lê os horários todos e escreve no config os pares de turmas que se sobrepõem
 * (`choques`: «UC|turma» → [«UC|turma»]). À hora da abertura o bot sabe, sem pedir nada ao site, que planos B ainda cabem ao lado do que já tem.
 *
 * Antes, uma alternativa que pudesse chocar com qualquer outra era deitada fora na proposta, e com as páginas reais havia UCs que ficavam sem plano B.
 * Puro: não lê ficheiros nem abre o site. Sem `choques` no config (escrito à mão, ou de antes), nada muda.
 */
const { conflitos, normalizar } = require('./horarios');

const MOTIVO_TUDO_CHOCA = 'as turmas que faltavam chocam com as que já tens';
const chave = (/** @type {string} */ uc, /** @type {string} */ codigo) => `${uc}|${codigo}`;

/**
 * Os pares de turmas que se sobrepõem, cada par uma vez. Duas turmas do mesmo grupo não contam: o bot só fica com uma.
 * @param {{ nome: string, opcoes: { codigo: string, eventos: any[] }[] }[]} grupos um por UC e tipo de aula
 * @param {(a: string, b: string) => boolean} [ignorar] pares que se aceitaram de propósito
 * @returns {Record<string, string[]>}
 */
function paresQueChocam(grupos, ignorar = () => false) {
    /** @type {Record<string, string[]>} */
    const pares = {};
    grupos.forEach((g, i) => g.opcoes.forEach(o => {
        const minha = chave(g.nome, o.codigo);
        for (const outro of grupos.slice(i + 1)) {
            for (const p of outro.opcoes) {
                const dela = chave(outro.nome, p.codigo);
                if (!ignorar(minha, dela) && conflitos(o.eventos, p.eventos).length) (pares[minha] ||= []).push(dela);
            }
        }
    }));
    return pares;
}

/** @typedef {Map<string, Set<string>>} Choques */

/** Os choques do config, vistos dos dois lados; `null` se não os há, ou se o dono mandou ignorar conflitos. @param {any} config @returns {Choques | null} */
function lerChoques(config) {
    const entradas = Object.entries(config?.choques ?? {});
    if (!entradas.length || config.conflitosReserva === 'ignorar') return null;
    /** @type {Choques} */
    const mapa = new Map();
    const juntar = (/** @type {string} */ a, /** @type {string} */ b) => mapa.set(a, (mapa.get(a) ?? new Set()).add(b));
    for (const [a, lista] of entradas) for (const b of /** @type {string[]} */ (lista)) { juntar(a, b); juntar(b, a); }
    return mapa;
}

/** Os mesmos choques com os nomes das UCs normalizados, como o feed os escreve. @param {Choques} choques */
function comNomesNormalizados(choques) {
    const n = (/** @type {string} */ k) => { const i = k.lastIndexOf('|'); return chave(normalizar(k.slice(0, i)), k.slice(i + 1)); };
    return new Map([...choques].map(([k, com]) => [n(k), new Set([...com].map(n))]));
}

/**
 * As turmas que já são do aluno, como chaves. Uma gravação por confirmar conta: pode ter ficado. Uma simulação só conta na corrida que a fez.
 * @param {{ estado?: any, simuladas?: Map<string, string[]> }} ciclo
 * @param {{ soCertas?: boolean, exceto?: string }} [quais] `soCertas`: sem as que estão por confirmar; `exceto`: a UC que se está a tentar, que a rota trata à parte
 */
function turmasQueTens({ estado, simuladas }, { soCertas = false, exceto } = {}) {
    /** @type {Set<string>} */
    const tens = new Set();
    const separar = (/** @type {any} */ t) => (typeof t === 'string' ? t.split(' e ') : []);
    for (const [nome, r] of Object.entries(/** @type {Record<string, any>} */ (estado?.ucs ?? {}))) {
        if (!r || nome === exceto) continue;
        const minhas = [...(r.jaInscritas ?? [])];
        if (!r.simulado && (r.fase === 'confirmada' || r.parcial)) minhas.push(...(r.turmas ?? separar(r.turma)));
        if (!soCertas && (r.fase === 'gravada' || r.fase === 'incerta')) minhas.push(...(r.tentativa ?? []));
        for (const codigo of minhas) tens.add(chave(nome, codigo));
    }
    for (const [nome, turmas] of simuladas ?? []) for (const codigo of turmas) tens.add(chave(nome, codigo));
    return tens;
}

/**
 * As opções de uma UC pela ordem em que vale a pena tentá-las agora. Saem as que chocam com o que já se tem. A 1.ª fica sempre à frente; das outras, vão para o
 * fim as que tiravam a última hipótese a uma UC ainda por fazer, ou a outro tipo de aula desta.
 * @param {{ uc: string, opcoes: string[], choques: Choques | null, tens: Set<string>, porFazer?: { nome: string, opcoes?: string[], perfis?: Record<string, string[]> }[], outrosTipos?: string[][] }} p
 * @returns {{ tentar: string[], chocam: { codigo: string, com: string }[] }}
 */
function ordemViva({ uc, opcoes, choques, tens, porFazer = [], outrosTipos = [] }) {
    if (!choques) return { tentar: opcoes, chocam: [] };
    const chocaCom = (/** @type {string} */ k, /** @type {Set<string>} */ outras) => [...(choques.get(k) ?? [])].find(c => outras.has(c));
    /** @type {{ codigo: string, com: string }[]} */
    const chocam = [];
    const cabem = opcoes.filter(codigo => {
        const com = chocaCom(chave(uc, codigo), tens);
        if (com) chocam.push({ codigo, com: com.replace('|', ' ') });
        return !com;
    });
    const deUma = (/** @type {string} */ nome, /** @type {string[][]} */ listas) => listas.map(lista => lista.map(c => chave(nome, c)).filter(k => !chocaCom(k, tens)));
    const grupos = [...deUma(uc, outrosTipos), ...porFazer.filter(o => o.nome !== uc).flatMap(o => deUma(o.nome, o.perfis ? Object.values(o.perfis) : [o.opcoes ?? []]))];
    const seca = (/** @type {string} */ codigo) => grupos.some(g => g.length > 0 && g.every(k => choques.get(k)?.has(chave(uc, codigo))));
    const tarde = cabem.filter(codigo => codigo !== opcoes[0] && seca(codigo));
    return { tentar: [...cabem.filter(c => !tarde.includes(c)), ...tarde], chocam };
}

module.exports = { paresQueChocam, lerChoques, comNomesNormalizados, turmasQueTens, ordemViva, chave, MOTIVO_TUDO_CHOCA };
