'use strict';
/**
 * C1.1: máquina de estados por UC. Módulo puro (princípio 7): não lê nem
 * escreve ficheiros, não escreve no terminal; recebe um registo e devolve outro.
 *
 *   pendente → selecionada → gravada → confirmada | incerta | pendente (parcial/recusa explícita)
 *   incerta  → confirmada | pendente (só depois de reconciliar com a lista) | incerta
 *   pendente → confirmada (só com a lista lida: a UC já estava inscrita)
 *   pendente → falhada → pendente (uma execução nova tenta outra vez)
 *
 * «incerta» não é «falhou» (regra 4): gravámos e não conseguimos confirmar. Daí
 * só se sai a ler a lista de inscrições; nunca se regrava às cegas. «gravada» é
 * escrita ANTES de clicar em «Gravar»: se o processo morrer a meio, o próximo
 * arranque encontra «gravada» e trata-a como «incerta».
 */
const FASES = Object.freeze(['pendente', 'selecionada', 'gravada', 'confirmada', 'incerta', 'falhada']);

const TRANSICOES = Object.freeze({
    pendente: ['selecionada', 'pendente', 'falhada', 'confirmada'],
    selecionada: ['selecionada', 'pendente', 'gravada', 'falhada'],
    gravada: ['confirmada', 'incerta', 'pendente'],
    incerta: ['incerta', 'confirmada', 'pendente'],
    confirmada: [],
    falhada: ['pendente']
});

/** Fase de um registo; os antigos (sem `fase`) são lidos com prudência. @param {Record<string, any>|null|undefined} [registo] @returns {keyof typeof TRANSICOES} */
function faseDe(registo) {
    if (!registo) return 'pendente';
    if (FASES.includes(registo.fase)) return registo.fase;
    if (registo.sucesso === true && registo.simulado !== true) return 'confirmada';
    if (registo.desistir === true) return 'incerta';
    return 'pendente';
}

/** Só se pode gravar a partir de pendente ou selecionada. @param {Record<string, any>|null|undefined} registo */
function podeGravar(registo) {
    const fase = faseDe(registo);
    return fase === 'pendente' || fase === 'selecionada';
}

/**
 * Devolve o registo novo (nunca altera o antigo) ou lança se a transição não
 * for permitida. Só `gravacoesSemConfirmacao` passa de um registo para o seguinte;
 * o resto vem de `dados`.
 */
/** @param {Record<string, any>|null|undefined} registo @param {string} para @param {Record<string, any>} [dados] */
function transitar(registo, para, dados = {}) {
    if (!FASES.includes(para)) throw new Error(`Fase desconhecida: «${para}».`);
    const de = faseDe(registo);
    if (!(/** @type {readonly string[]} */ (TRANSICOES[de])).includes(para)) {
        throw new Error(`Transição não permitida: ${de} → ${para}${de === 'incerta' ? ' (reconcilia primeiro com a lista de inscrições)' : ''}.`);
    }
    if ((de === 'incerta' || de === 'pendente') && (para === 'pendente' || para === 'confirmada') && de !== para && dados.reconciliada !== true) {
        throw new Error(`Transição não permitida: ${de} → ${para} sem reconciliar com a lista de inscrições.`);
    }
    if (de === 'gravada' && para === 'pendente') {
        const parcial = dados.parcial === true && Array.isArray(dados.turmas) && dados.turmas.length > 0
            && Array.isArray(dados.faltam) && dados.faltam.length > 0;
        const respostaRejeitada = dados.respostaRejeitada === true;
        if (!parcial && !respostaRejeitada) throw new Error('Transição não permitida: gravada → pendente só serve para um parcial ou uma recusa explícita do servidor.');
    }
    const nome = dados.uc || registo?.uc;
    if (typeof nome !== 'string' || !nome.trim()) throw new Error('Falta o nome da UC.');
    const { reconciliada, respostaRejeitada, ...resto } = dados; // provas da transição não ficam no registo
    /** @type {Record<string, any>} */
    const novo = { ...resto, uc: nome, fase: para, sucesso: para === 'confirmada' };
    const contador = resto.gravacoesSemConfirmacao ?? registo?.gravacoesSemConfirmacao;
    if (contador !== undefined) novo.gravacoesSemConfirmacao = contador;
    return novo;
}

/** Um processo que parou depois do clique em «Gravar» deixa «gravada»: no arranque passa a «incerta». @param {Record<string, any>} registo */
function aposReinicio(registo) {
    const fase = faseDe(registo);
    if (fase === 'gravada') {
        return { ...registo, fase: 'incerta', sucesso: false, gravacoesSemConfirmacao: (registo.gravacoesSemConfirmacao || 0) + 1, motivo: 'o bot parou depois de clicar em «Gravar», antes de confirmar (reinício): reconcilia com a lista antes de gravar outra vez' };
    }
    if (fase === 'selecionada') return { ...registo, fase: 'pendente', sucesso: false };
    return registo;
}

module.exports = { FASES, TRANSICOES, faseDe, podeGravar, transitar, aposReinicio };
