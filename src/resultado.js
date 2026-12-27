'use strict';
/**
 * R541 (D466): o que ficou, depois da hora H. Junta o `estado.json` (o que se gravou), as opções do `config.json` (que escolha era) e o último
 * retrato (a que horas são as aulas). Só leitura; a única escrita é o `.ics`, a pedido. Só o que está confirmado entra no horário: uma simulação
 * ou uma gravação incerta nunca aparece como aula (regra 4).
 */
const path = require('node:path');
const { categoria } = require('./posmortem');
const { perfisDaUC } = require('./config');
const { aulasDaProposta } = require('./icsDaProposta');
const { gerarIcs } = require('./calendario');
const { escreverPrivado, garantirPastaPrivada } = require('./escritaPrivada');

const NOME_DO_ICS_FINAL = 'outputs/horario-final.ics';
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** @param {any} registo as turmas em que a UC está confirmada @returns {string[]} */
function turmasConfirmadas(registo) {
    const cat = categoria(registo ?? {});
    if (cat === 'confirmada') return registo.turmas?.length ? registo.turmas : registo.turma ? [registo.turma] : [];
    if (cat === 'parcial') return registo.turmas ?? [];
    return [];
}

/** «1.ª escolha», ou por tipo «TP: 1.ª escolha · PL: 2.ª escolha». @param {any} uc @param {string[]} turmas */
function escolhasDe(uc, turmas) {
    return perfisDaUC(uc).map(({ perfil, opcoes }) => {
        const i = opcoes.findIndex((/** @type {string} */ c) => turmas.includes(c));
        return i < 0 ? null : `${perfil ? `${perfil}: ` : ''}${i + 1}.ª escolha`;
    }).filter(Boolean).join(' · ');
}

/**
 * @param {{ ucs: any[], estado: { ucs: Record<string, any> }, retrato?: any }} entrada
 */
function resultadoFinal({ ucs, estado, retrato = null }) {
    const itens = ucs.map(uc => {
        const registo = estado.ucs[uc.nome];
        const cat = registo ? categoria(registo) : 'pendente';
        const turmas = turmasConfirmadas(registo);
        const base = { uc: String(uc.nome), turmas };
        if (cat === 'confirmada') return { ...base, situacao: 'inscrito', detalhe: escolhasDe(uc, turmas) };
        if (cat === 'parcial') return { ...base, situacao: 'a meio', detalhe: `falta ${(registo.faltam ?? []).join(' e ') || 'um tipo de aula'}` };
        if (cat === 'incerta') return { ...base, situacao: 'por confirmar', detalhe: 'vê no InforEstudante se ficou gravada' };
        if (cat === 'simulada') return { ...base, situacao: 'simulado', detalhe: 'nada foi gravado' };
        return { ...base, situacao: 'sem turma', detalhe: String(registo?.motivo ?? 'ainda não foi tentada') };
    });
    const escolhas = itens.flatMap(i => i.turmas.map(codigo => ({ uc: i.uc, codigo })));
    const datadas = retrato ? aulasDaProposta(retrato, { escolhas }) : [];
    /** @type {Map<string, { dia: string, inicio: string, fim: string, fixa: boolean, rotulo: string }>} */
    const semana = new Map();
    for (const a of datadas) {
        const dia = DIAS[new Date(`${a.inicio.slice(0, 10)}T12:00:00`).getDay()];
        const aula = { dia, inicio: a.inicio.slice(11), fim: a.fim.slice(11), fixa: false, rotulo: `${sigla(a.uc)} ${a.turma}` };
        semana.set(JSON.stringify(aula), aula);
    }
    const comHorario = new Set(datadas.map(a => `${a.uc}|${a.turma}`));
    return {
        itens, datadas, semana: [...semana.values()],
        semHorario: escolhas.filter(e => !comHorario.has(`${e.uc}|${e.codigo}`)).length, // turmas confirmadas de que não se conhece a hora
        inscritas: itens.filter(i => i.situacao === 'inscrito').length,
        porCacar: itens.filter(i => i.situacao === 'sem turma' || i.situacao === 'a meio').length
    };
}

/** «Análise Matemática II» dá «AM II». @param {string} nome */
function sigla(nome) {
    const palavras = nome.replace(/\*/g, '').trim().split(/\s+/);
    const romano = /^[IVX]+$/.test(palavras[palavras.length - 1]) && palavras.length > 1 ? palavras.pop() : null;
    const iniciais = palavras.filter(p => /^\p{Lu}/u.test(p)).map(p => p[0]).join('') || nome.slice(0, 4);
    return romano ? `${iniciais} ${romano}` : iniciais;
}

/** Escreve o calendário e devolve o caminho, ou `null` sem aulas. @param {any[]} datadas @param {{ pasta?: string, agora?: Date }} [opcoes] */
function escreverIcsFinal(datadas, { pasta = '.', agora = new Date() } = {}) {
    if (!datadas.length) return null;
    const caminho = path.join(pasta, NOME_DO_ICS_FINAL);
    garantirPastaPrivada(path.dirname(caminho));
    escreverPrivado(caminho, gerarIcs(datadas, { agora }));
    return NOME_DO_ICS_FINAL;
}

module.exports = { resultadoFinal, escolhasDe, escreverIcsFinal, sigla, NOME_DO_ICS_FINAL };
