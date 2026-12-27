'use strict';
/**
 * Beta F2 (decisão 4 da R440, P14 em docs/DESIGN-iA.md): a ordem por que o bot tenta as UCs, numa só aba.
 *
 * Por omissão (`ordemDasUCs` ausente ou `"lista"`) é a ordem da lista do config, que pode ser a prioridade do aluno: nada muda.
 * Com `"ordemDasUCs": "escassez"` tentam-se primeiro as UCs com mais risco de esgotar, por dois sinais locais:
 *   1. `vagasVistas` (as vagas que o aluno viu nas turmas aceites e escreveu na UC; o iA não as escreve: antes da abertura a página raramente as mostra): menos vagas, mais cedo;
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
 * R556 (D482): a ordem que uma configuração nova recebe com o «sim» à proposta do iA. Só quando ainda não há cadeiras escritas (ou só o modelo por
 * preencher) nem uma ordem escolhida: a ordem de uma lista que já existe pode ser a prioridade do aluno (G14).
 * @param {any} atual o config.json de agora, ou `undefined`
 * @returns {'escassez' | undefined}
 */
function ordemDaConfigNova(atual) {
    const escritas = (Array.isArray(atual?.unidadesCurriculares) ? atual.unidadesCurriculares : []).filter((/** @type {any} */ uc) => !/^PREENCHER\b/.test(String(uc?.nome)));
    return atual?.ordemDasUCs === undefined && !escritas.length ? 'escassez' : undefined;
}

module.exports = { ordemDaConfigNova, ORDENS, sinalDeEscassez, ordenarUCs, linhaDaOrdem };
