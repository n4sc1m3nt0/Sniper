'use strict';
/**
 * P2a (C3.11, D211, `docs/DESIGN-iA.md`): medir o espaço de procura do planeador antes de prometer uma pesquisa exata. O `otimizarOpcoes` percorre todas as
 * combinações (uma opção de cada grupo, sem poda); este módulo conta quantas são, gera cenários sintéticos e determinísticos (nunca dados reais: «Docente N»,
 * UCs inventadas) e mede o tempo de uma procura. O tempo só se mostra; nenhum teste o exige, porque depende da máquina (a lição do CI da R279).
 *
 * @typedef {import('./otimizador').CursoHorario} CursoHorario
 * @typedef {{ inicio: number, fim: number, inicioStr: string, fimStr: string, titulo: string }} EventoSintetico
 */

/** Gerador pseudoaleatório pequeno e determinístico (mulberry32): a mesma semente dá sempre o mesmo cenário. */
function gerador(/** @type {number} */ semente) {
    let a = semente >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const DOIS = (/** @type {number} */ n) => String(n).padStart(2, '0');
const SEGUNDA_BASE = Date.UTC(2027, 1, 15) / 60000; // uma segunda-feira, em minutos desde a época (como os eventos do retrato)
const texto = (/** @type {number} */ minutos) => { const d = new Date(minutos * 60000); return `${d.getUTCFullYear()}-${DOIS(d.getUTCMonth() + 1)}-${DOIS(d.getUTCDate())} ${DOIS(d.getUTCHours())}:${DOIS(d.getUTCMinutes())}`; };

/**
 * O número de combinações que o otimizador percorre: o produto do número de opções com eventos de cada grupo (um grupo sem opções válidas conta 1).
 * Devolve `Infinity` se passar do que um número inteiro seguro guarda.
 * @param {CursoHorario[]} cursos
 */
function combinacoesDe(cursos) {
    let total = 1;
    for (const c of cursos) {
        const validas = c.opcoes.filter(o => Array.isArray(o.eventos) && o.eventos.length > 0).length;
        total *= Math.max(1, validas);
        if (total > Number.MAX_SAFE_INTEGER) return Infinity;
    }
    return total;
}

/**
 * Um cenário inventado: `grupos` grupos (UC e tipo de aula), cada um com `opcoes` turmas; cada turma tem uma aula por semana, durante `semanas` semanas,
 * num dia útil e hora ao acaso (1 ou 2 horas). Eventos no mesmo formato dos do retrato.
 * @param {{ grupos: number, opcoes: number, semanas?: number, semente?: number }} pedido
 * @returns {{ nome: string, opcoes: { codigo: string, eventos: EventoSintetico[] }[] }[]}
 */
function cenarioSintetico({ grupos, opcoes, semanas = 15, semente = 1 }) {
    const sorteio = gerador(semente);
    return Array.from({ length: grupos }, (_, g) => ({
        nome: `UC${g + 1}|TP`,
        opcoes: Array.from({ length: opcoes }, (__, o) => {
            const dia = Math.floor(sorteio() * 5), hora = 8 + Math.floor(sorteio() * 11), duracao = 60 * (1 + Math.floor(sorteio() * 2));
            const eventos = Array.from({ length: semanas }, (___, semana) => {
                const inicio = SEGUNDA_BASE + semana * 7 * 1440 + dia * 1440 + hora * 60;
                return { inicio, fim: inicio + duracao, inicioStr: texto(inicio), fimStr: texto(inicio + duracao), titulo: `UC${g + 1} (TP${o + 1}) Docente ${o + 1}` };
            });
            return { codigo: `TP${o + 1}`, eventos };
        })
    }));
}

/**
 * Corre uma procura e mede-a. `otimizar` e `relogio` são injetáveis para os testes.
 * @param {CursoHorario[]} cursos
 * @param {{ otimizar?: (cursos: CursoHorario[]) => { conflitos: number, pontuacao: number }, relogio?: () => number }} [dep]
 */
function medirProcura(cursos, { otimizar = c => require('./otimizador').otimizarOpcoes(c), relogio = () => Number(process.hrtime.bigint()) / 1e6 } = {}) {
    const combinacoes = combinacoesDe(cursos);
    const inicio = relogio();
    const r = otimizar(cursos);
    const ms = relogio() - inicio;
    return { combinacoes, ms, porCombinacaoUs: combinacoes > 0 && Number.isFinite(combinacoes) ? (ms * 1000) / combinacoes : null, conflitos: r.conflitos, pontuacao: r.pontuacao };
}

module.exports = { combinacoesDe, cenarioSintetico, medirProcura, gerador };
