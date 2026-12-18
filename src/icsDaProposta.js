'use strict';
/**
 * R526 (item 11): o calendário do horário que o iA propôs (`outputs/horario-do-ia.ics`), com todas as aulas das turmas propostas, para o
 * aluno o juntar ao calendário dele. A sala vem do título do evento do feed («ALGATP2(DEI - C5.4)» dá «DEI - C5.4»). Reutiliza o `gerarIcs`
 * do `npm run ics`. `outputs/` está no `.gitignore`.
 */
const fs = require('node:fs');
const path = require('node:path');
const { gerarIcs } = require('./calendario');

const NOME_DO_ICS = 'outputs/horario-do-ia.ics';
const DATA_HORA = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;

/**
 * @param {{ ucs: { nome: string, turmas: { codigo: string, eventos?: { inicioStr: string, fimStr: string, titulo?: string }[] }[] }[] }} retrato
 * @param {{ escolhas?: { uc: string, codigo: string | null }[] }} proposta
 * @returns {import('./calendario').AulaInscrita[]}
 */
function aulasDaProposta(retrato, proposta) {
    /** @type {import('./calendario').AulaInscrita[]} */
    const aulas = [];
    for (const e of proposta?.escolhas ?? []) {
        const turma = retrato?.ucs?.find(u => u.nome === e.uc)?.turmas.find(t => t.codigo === e.codigo);
        for (const ev of turma?.eventos ?? []) {
            if (!DATA_HORA.test(ev.inicioStr) || !DATA_HORA.test(ev.fimStr)) continue;
            const sala = (/\(([^()]+)\)\s*$/.exec(String(ev.titulo ?? '')) ?? [])[1]?.trim() || null;
            aulas.push({ id: `ia-${e.uc}-${e.codigo}-${ev.inicioStr}`, uc: e.uc, turma: e.codigo, sala, inicio: ev.inicioStr, fim: ev.fimStr });
        }
    }
    return aulas;
}

/** Escreve o `.ics` e devolve o caminho; `null` sem aulas (não se gera um calendário vazio). */
function escreverIcsDaProposta(/** @type {any} */ retrato, /** @type {any} */ proposta, pasta = '.', agora = new Date()) {
    const aulas = aulasDaProposta(retrato, proposta);
    if (!aulas.length) return null;
    const caminho = path.join(pasta, NOME_DO_ICS);
    fs.mkdirSync(path.dirname(caminho), { recursive: true });
    fs.writeFileSync(caminho, gerarIcs(aulas, { agora }));
    return caminho;
}

module.exports = { aulasDaProposta, escreverIcsDaProposta, NOME_DO_ICS };
