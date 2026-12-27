'use strict';
/**
 * Beta F2 (decisão 4 da R440, P14 em docs/DESIGN-iA.md): a ordem por que o bot tenta as UCs, numa só aba.
 *
 * Por omissão (`ordemDasUCs` ausente ou `"lista"`) é a ordem da lista do config, que pode ser a prioridade do aluno: nada muda.
 * Com `"ordemDasUCs": "escassez"` tentam-se primeiro as UCs com mais risco de esgotar, por dois sinais locais:
 *   1. `vagasVistas` (as vagas nas turmas aceites, que o iA lê das páginas e escreve em cada UC desde a R557, ou que o aluno escreve à mão): menos vagas, mais cedo;
 *   2. sem esse número, o número de turmas aceites (numa UC com perfis, o tipo com menos): menos alternativas, mais cedo.
 * As UCs com vagas vistas vêm antes das que não as têm (um número visto vale mais que uma contagem de turmas). Empates mantêm a ordem da lista.
 * A ordem das turmas DENTRO de cada UC nunca muda: é a preferência do aluno. Não há histórico de outros alunos nem rede: só o que está no config.
 */

/** @typedef {{ nome: string, opcoes?: string[], perfis?: Record<string, string[] | string>, vagasVistas?: number }} UCDoConfig */

const ORDENS = Object.freeze(['lista', 'escassez']);

/**
 * @param {UCDoConfig} uc
 * @returns {{ vagas: number | null, turmas: number }}
 */
function sinalDeEscassez(uc) {
    const vagas = Number.isInteger(uc.vagasVistas) && /** @type {number} */ (uc.vagasVistas) >= 0 ? /** @type {number} */ (uc.vagasVistas) : null;
    const contagens = uc.perfis && typeof uc.perfis === 'object'
        ? Object.values(uc.perfis).map(lista => (Array.isArray(lista) ? lista.length : 1))
        : [Array.isArray(uc.opcoes) ? uc.opcoes.length : 0];
    return { vagas, turmas: contagens.length ? Math.min(...contagens) : 0 };
}

/**
 * @template {UCDoConfig} U
 * @param {U[]} ucs
 * @param {string} [ordem]
 * @returns {U[]} uma lista nova (a original fica igual)
 */
function ordenarUCs(ucs, ordem = 'lista') {
    if (ordem !== 'escassez') return ucs.slice();
    return ucs.map((uc, indice) => ({ uc, indice, sinal: sinalDeEscassez(uc) }))
        .sort((a, b) => {
            if ((a.sinal.vagas === null) !== (b.sinal.vagas === null)) return a.sinal.vagas === null ? 1 : -1;
            if (a.sinal.vagas !== null && b.sinal.vagas !== null && a.sinal.vagas !== b.sinal.vagas) return a.sinal.vagas - b.sinal.vagas;
            if (a.sinal.vagas === null && a.sinal.turmas !== b.sinal.turmas) return a.sinal.turmas - b.sinal.turmas;
            return a.indice - b.indice;
        })
        .map(x => x.uc);
}

/**
 * A linha do registo que diz a ordem escolhida (só com a ordem por escassez; com a da lista não há nada a dizer).
 * @param {UCDoConfig[]} ucsOrdenadas
 * @param {string} [ordem]
 * @returns {string | null}
 */
function linhaDaOrdem(ucsOrdenadas, ordem) {
    if (ordem !== 'escassez') return null;
    const porque = (/** @type {UCDoConfig} */ uc) => {
        const { vagas, turmas } = sinalDeEscassez(uc);
        return vagas !== null ? `${vagas} ${vagas === 1 ? 'vaga' : 'vagas'}` : `${turmas} ${turmas === 1 ? 'turma' : 'turmas'}`;
    };
    return `Ordem por escassez (ordemDasUCs): ${ucsOrdenadas.map(uc => `${uc.nome} (${porque(uc)})`).join(', ')}.`;
}

/**
 * R557 (D484): escreve em cada UC as vagas que o iA leu nas turmas aceites, para a ordem por risco usar números a sério. As páginas mostram-nas antes da
 * abertura. Somam-se por tipo de aula e conta o tipo mais apertado. Zero antes da abertura quer dizer «ainda não se sabe». As UCs já inscritas não entram; se de
 * alguma das outras não se souber nada, não se escreve nenhum: comparar um número com nenhum punha à frente a errada.
 * @param {any} config @param {{ ucs: { nome: string, turmas: { codigo: string, vagas: number | null, estado: string | null }[] }[] }} retrato
 */
function comVagasVistas(config, retrato) {
    /** @type {Map<string, number>} */
    const vistas = new Map();
    for (const uc of config.unidadesCurriculares) {
        const turmas = retrato.ucs.find(u => u.nome === uc.nome)?.turmas ?? [];
        const grupos = (uc.perfis ? Object.values(uc.perfis) : [uc.opcoes]).map(lista => lista.map((/** @type {string} */ c) => turmas.find(t => t.codigo === c))).filter(g => !g.some((/** @type {any} */ t) => t?.estado === 'escolhida'));
        if (!grupos.length) continue;
        const somas = grupos.map(g => g.map((/** @type {any} */ t) => (t?.estado === 'sem-vagas' ? 0 : t?.vagas > 0 ? t.vagas : NaN)).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0)).filter(Number.isFinite);
        if (!somas.length) return config;
        vistas.set(uc.nome, Math.min(...somas));
    }
    return { ...config, unidadesCurriculares: config.unidadesCurriculares.map((/** @type {any} */ uc) => (vistas.has(uc.nome) ? { ...uc, vagasVistas: vistas.get(uc.nome) } : uc)) };
}

/**
 * R556 (D482): a ordem que uma configuração nova recebe com o «sim» à proposta do iA. Só quando ainda não há cadeiras escritas (ou só o modelo por
 * preencher) nem uma ordem escolhida: a ordem de uma lista que já existe pode ser a prioridade do aluno (G14).
 * @param {any} atual o config.json de agora, ou `undefined`
 * @returns {'escassez' | undefined}
 */
function ordemDaConfigNova(atual) {
    const escritas = (Array.isArray(atual?.unidadesCurriculares) ? atual.unidadesCurriculares : []).filter((/** @type {any} */ uc) => !/^PREENCHER\b/.test(String(uc?.nome)));
    return atual?.ordemDasUCs === undefined && !escritas.length ? 'escassez' : undefined;
}

module.exports = { comVagasVistas, ordemDaConfigNova, ORDENS, sinalDeEscassez, ordenarUCs, linhaDaOrdem };
