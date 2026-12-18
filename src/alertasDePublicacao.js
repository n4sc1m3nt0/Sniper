'use strict';
/**
 * R526 (item 5): o que o site publicou, desde a leitura anterior, para o semestre a preparar (`ucsDoAlvo`): as datas das inscrições, as turmas
 * ou os horários. Cada um é um alerta que diz para correr o iA outra vez. Não depende do `config.json`: um aluno sem UCs configuradas também
 * é avisado. Puro: recebe as duas leituras e a hora.
 *
 * Falha fechado: sem leitura anterior, ou com a página da UC por ler numa das leituras, não há alerta (não se sabe se é novo).
 */
const { ucsDoAlvo } = require('./situacao');

/** @typedef {{ uc: string, nome: string, motivo: 'datas-publicadas' | 'turmas-publicadas' | 'horarios-publicados', abre?: string, alteracoes: any[] }} AlertaDePublicacao */

const curta = (/** @type {{ dia: string, hora: string }} */ d) => `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)} às ${d.hora}`;
const comHorario = (/** @type {any} */ u) => (Array.isArray(u?.turmas) ? u.turmas : []).filter((/** @type {any} */ t) => t && t.horario).length;
const numTurmas = (/** @type {any} */ u) => (Array.isArray(u?.turmas) ? u.turmas.length : 0);

/**
 * @param {{ retratoAnterior: any, retrato: any, agora: Date }} entrada
 * @returns {AlertaDePublicacao[]}
 */
function alertasDePublicacao({ retratoAnterior, retrato, agora }) {
    if (!retratoAnterior || !Array.isArray(retratoAnterior.ucs) || !retrato || !Array.isArray(retrato.ucs)) return [];
    const alvo = new Set(ucsDoAlvo(retrato.ucs, agora));
    /** @type {AlertaDePublicacao[]} */
    const alertas = [];
    for (const u of retrato.ucs) {
        if (!alvo.has(u.codigo)) continue;
        const velha = retratoAnterior.ucs.find((/** @type {any} */ x) => x && x.codigo === u.codigo);
        if (!velha) continue;
        if (!velha.inicio && u.inicio) alertas.push({ uc: u.codigo, nome: u.nome, motivo: 'datas-publicadas', abre: curta(u.inicio), alteracoes: [] });
        if (velha.pagina === false || u.pagina === false) continue;
        if (numTurmas(velha) === 0 && numTurmas(u) > 0) alertas.push({ uc: u.codigo, nome: u.nome, motivo: 'turmas-publicadas', alteracoes: [] });
        else if (numTurmas(velha) > 0 && comHorario(velha) === 0 && comHorario(u) > 0) alertas.push({ uc: u.codigo, nome: u.nome, motivo: 'horarios-publicados', alteracoes: [] });
    }
    return alertas;
}

module.exports = { alertasDePublicacao };
