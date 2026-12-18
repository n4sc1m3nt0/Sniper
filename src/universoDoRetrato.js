'use strict';
/**
 * R526 (item 7): o universo do mock feito a partir do que o iA leu (o retrato), para ensaiar o dia D com as tuas UCs: os mesmos nomes de UC,
 * os mesmos tipos e códigos de turma (os do config.json), o horário semanal e as vagas. Sem os nomes dos docentes. Guarda-se em
 * `retratos/universo-do-ia.json`, que o `.gitignore` cobre (tem as tuas UCs). O mock serve-o com `MOCK_UNIVERSO_FICHEIRO`.
 *
 * O mock só sabe uma aula semanal por turma, em horas inteiras: usa-se a primeira aula da turma, com as horas arredondadas para fora.
 */
const fs = require('node:fs');
const path = require('node:path');
const { tipoTurma } = require('./horarios');

const NOME_DO_UNIVERSO = 'retratos/universo-do-ia.json';
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];

/** @param {{ inicioStr?: string, fimStr?: string }} ev @returns {string | null} «Seg 09h-11h» */
function horarioSemanal(ev) {
    const [dia, inicio] = String(ev?.inicioStr ?? '').split(' ');
    const fim = String(ev?.fimStr ?? '').split(' ')[1];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia ?? '') || !/^\d{2}:\d{2}$/.test(inicio ?? '') || !/^\d{2}:\d{2}$/.test(fim ?? '')) return null;
    const d = new Date(`${dia}T12:00:00Z`).getUTCDay();
    if (d === 0 || d === 6) return null; // o mock só tem dias úteis
    const h0 = Number(inicio.slice(0, 2));
    const h1 = Math.min(23, Number(fim.slice(0, 2)) + (fim.slice(3) === '00' ? 0 : 1));
    return h1 > h0 ? `${DIAS[d]} ${String(h0).padStart(2, '0')}h-${String(h1).padStart(2, '0')}h` : null;
}

/**
 * @param {{ ucs: { codigo: string, nome: string, pagina?: boolean, turmas: { codigo: string, vagas: number | null, estado: string, eventos: any[] }[] }[] }} retrato
 * @returns {import('../mock/universo').UCDoMock[]}
 */
function universoDoRetrato(retrato) {
    /** @type {import('../mock/universo').UCDoMock[]} */
    const universo = [];
    for (const uc of retrato?.ucs ?? []) {
        if (uc.pagina === false) continue;
        /** @type {Map<string, import('../mock/universo').TurmaDoMock[]>} */
        const porTipo = new Map();
        for (const t of uc.turmas ?? []) {
            const horario = horarioSemanal((t.eventos ?? [])[0]);
            if (!horario) continue;
            const semVagas = t.estado === 'sem-vagas';
            const turma = { codigo: t.codigo, prof: 'Docente', horario, ...(semVagas ? { disabled: true, vagas: 0 } : typeof t.vagas === 'number' ? { vagas: t.vagas } : {}) };
            porTipo.set(tipoTurma(t.codigo), [...(porTipo.get(tipoTurma(t.codigo)) ?? []), turma]);
        }
        if (porTipo.size) universo.push({ slug: `uc-${uc.codigo}`, nome: uc.nome, tabelas: [...porTipo].map(([tipo, turmas]) => ({ tipo, turmas })) });
    }
    return universo;
}

/** Escreve o universo em `retratos/universo-do-ia.json` (na pasta dada) e devolve o caminho; `null` se não houver nada para ensaiar. */
function guardarUniversoDoIA(/** @type {any} */ retrato, pasta = '.') {
    const universo = universoDoRetrato(retrato);
    if (!universo.length) return null;
    const caminho = path.join(pasta, NOME_DO_UNIVERSO);
    fs.mkdirSync(path.dirname(caminho), { recursive: true });
    fs.writeFileSync(caminho, JSON.stringify(universo, null, 2) + '\n');
    return caminho;
}

module.exports = { universoDoRetrato, guardarUniversoDoIA, horarioSemanal, NOME_DO_UNIVERSO };
