'use strict';
/**
 * R526 (item 2): os cenários lado a lado. Além da proposta com as preferências do aluno, o iA tenta outros compromissos e mostra os que
 * mudam alguma turma (e não trazem mais sobreposições), com o que muda. O aluno escolhe um e o iA volta a propor com ele (`--cenario id`).
 * Puro: corre o mesmo `propostaDeTurmas` sobre o retrato já lido, sem voltar ao site.
 */
const { propostaDeTurmas } = require('./proposta');

/** @typedef {{ id: string, rotulo: string, preferencias?: (p: Record<string, any>) => Record<string, any>, opcoes?: { pesoDaOrdem: number } }} Cenario */
/** @typedef {{ uc: string, tipo: string, de: string | null, para: string | null }} Diferenca */

/** @type {Cenario[]} */
const CENARIOS = [
    { id: 'manhas-livres', rotulo: 'Manhãs livres', preferencias: p => ({ ...p, janelasPreferidas: [{ inicio: '13:00', fim: '20:00' }], pesos: { ...(p.pesos ?? {}), foraJanela: Math.max(p.pesos?.foraJanela ?? 5, 8) } }) },
    { id: 'tardes-livres', rotulo: 'Tardes livres', preferencias: p => ({ ...p, janelasPreferidas: [{ inicio: '08:00', fim: '13:00' }], pesos: { ...(p.pesos ?? {}), foraJanela: Math.max(p.pesos?.foraJanela ?? 5, 8) } }) },
    { id: 'mais-vagas', rotulo: 'Mais vagas', opcoes: { pesoDaOrdem: 1000 } }, // as turmas vêm por vagas: o peso da ordem (por cima das preferências, que pesam por aula) favorece as mais livres
    { id: 'menos-buracos', rotulo: 'Menos buracos', preferencias: p => ({ ...p, buracoMaximo: 0, pesos: { ...(p.pesos ?? {}), buraco: Math.max(p.pesos?.buraco ?? 3, 10) } }) }
];
const MAXIMO = 3;
/** R565: os cenários são um extra: com centenas de turmas, quatro procuras inteiras eram mais de dez segundos. */
const NOS_POR_CENARIO = 60000;

/** @param {string} id @returns {Cenario} */
function cenario(id) {
    const c = CENARIOS.find(x => x.id === id);
    if (!c) throw new Error(`--cenario: cenário desconhecido: «${id}» (${CENARIOS.map(x => x.id).join(', ')}).`);
    return c;
}
/** @param {string} id @param {Record<string, any>} preferencias */
const preferenciasDoCenario = (id, preferencias) => { const c = cenario(id); return c.preferencias ? c.preferencias(preferencias ?? {}) : { ...(preferencias ?? {}) }; };
/** @param {string} id */
const opcoesDoCenario = id => ({ ...(cenario(id).opcoes ?? {}) });

/** @param {any} proposta */
const chave = proposta => (proposta.escolhas ?? []).map((/** @type {any} */ e) => `${e.uc}|${e.tipo}|${e.codigo}`).sort().join(';');

/**
 * @param {any} retrato @param {any} base a proposta principal
 * @param {Record<string, any>} opcoes as mesmas opções que a principal recebeu
 * @param {typeof propostaDeTurmas} [propor] injetável nos testes
 * @returns {{ id: string, rotulo: string, diferencas: Diferenca[] }[]}
 */
function cenariosDaProposta(retrato, base, opcoes, propor = propostaDeTurmas) {
    if (!base || base.estado !== 'ok' || !Array.isArray(base.escolhas)) return [];
    const vistos = new Set([chave(base)]);
    /** @type {{ id: string, rotulo: string, diferencas: Diferenca[] }[]} */
    const achados = [];
    for (const c of CENARIOS) {
        if (achados.length >= MAXIMO) break;
        let p;
        try { p = propor(retrato, { ...opcoes, orcamento: Math.min(opcoes.orcamento ?? Infinity, NOS_POR_CENARIO), ...(c.opcoes ?? {}), preferencias: preferenciasDoCenario(c.id, opcoes.preferencias ?? {}) }); } catch (_) { continue; }
        if (p.estado !== 'ok' || (p.sobreposicoes?.length ?? 0) > (base.sobreposicoes?.length ?? 0) || vistos.has(chave(p))) continue;
        vistos.add(chave(p));
        const diferencas = base.escolhas.flatMap((/** @type {any} */ e) => {
            const outra = p.escolhas.find((/** @type {any} */ x) => x.uc === e.uc && x.tipo === e.tipo);
            return outra && outra.codigo !== e.codigo ? [{ uc: e.uc, tipo: e.tipo, de: e.codigo, para: outra.codigo }] : [];
        });
        if (diferencas.length) achados.push({ id: c.id, rotulo: c.rotulo, diferencas });
    }
    return achados;
}

const umaLinha = (/** @type {unknown} */ t) => String(t).replace(/\s+/g, ' ').trim();
/** «CENARIO id rótulo | UC tipo: de -> para; …», que a CLI lê. @param {ReturnType<typeof cenariosDaProposta>} cenarios */
const linhasDosCenarios = cenarios => cenarios.map(c => `CENARIO ${c.id} ${c.rotulo} | ${c.diferencas.map(d => `${umaLinha(d.uc)} ${d.tipo}: ${d.de ?? '-'} -> ${d.para ?? '-'}`).join('; ')}`);

module.exports = { CENARIOS, cenariosDaProposta, preferenciasDoCenario, opcoesDoCenario, linhasDosCenarios };
