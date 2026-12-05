'use strict';
/**
 * I3 (C3.10): a proposta. Liga o retrato (I2b) ao planeador (C3.1, `otimizador.js`) e às preferências de horário, e devolve uma turma por
 * tipo de aula de cada UC, com o motivo de cada escolha. Pura: recebe o retrato e devolve dados; não lê ficheiros nem abre o site.
 *
 * Falha fechado:
 * - uma combinação com sobreposições é «recusada»: não há `config` e as sobreposições vêm listadas;
 * - se o número de combinações passa de `LIMITE_DE_COMBINACOES` não se tenta nada («demasiado-grande»; restringe com `ucs`);
 * - uma UC sem página, sem turmas, sem horário (feed) ou com um tipo que não cabe em `perfis` fica de fora com o motivo.
 * As vagas só são mostradas; nunca decidem a escolha (plano I, «Vagas»).
 */
const { otimizarOpcoes } = require('./otimizador');
const { conflitos, tipoTurma } = require('./horarios');

const LIMITE_DE_COMBINACOES = 50000;

/**
 * @typedef {import('./retrato').UCDoRetrato} UCDoRetrato
 * @typedef {{ uc: string, tipo: string, codigo: string | null, horario: string | null, vagas: number | null, estado: string | null, motivos: string[] }} Escolha
 * @typedef {{ a: string, b: string, dia: string, horaA: string, horaB: string, vezes: number, primeira: string }} Sobreposicao
 */

/**
 * @param {{ ucs: UCDoRetrato[] }} retrato
 * @param {{ preferencias?: import('./otimizador').PreferenciasHorario, inscritas?: any[], ucs?: string[] }} [opcoes]
 *   `inscritas`: aulas já inscritas fora do retrato; `ucs`: códigos das UCs pedidas (por omissão, todas)
 */
function propostaDeTurmas(retrato, { preferencias = {}, inscritas = [], ucs } = {}) {
    /** @type {{ uc: string, motivo: string }[]} */
    const excluidas = [];
    /** @type {{ rotulo: string, nome: string, tipo: string, curso: { nome: string, opcoes: any[] } }[]} */
    const grupos = [];
    /** @type {Map<string, { nome: string, tipos: string[] }>} */
    const porUC = new Map();
    for (const uc of retrato.ucs) {
        const recusa = (/** @type {string} */ motivo) => { excluidas.push({ uc: uc.nome, motivo }); };
        if (ucs && !ucs.includes(uc.codigo)) { recusa('nao-pedida'); continue; }
        if (!uc.pagina) { recusa('sem-pagina'); continue; }
        if (uc.turmas.length === 0) { recusa('sem-turmas'); continue; }
        const comHorario = uc.turmas.filter(t => t.eventos.length > 0);
        if (comHorario.length === 0) { recusa('sem-horario'); continue; }
        /** @type {Map<string, typeof comHorario>} */
        const porTipo = new Map();
        for (const t of comHorario) porTipo.set(tipoTurma(t.codigo), [...(porTipo.get(tipoTurma(t.codigo)) ?? []), t]);
        if (porTipo.size > 1 && [...porTipo.keys()].some(tipo => !/^[A-Z]+$/.test(tipo))) { recusa('tipo-sem-perfil'); continue; }
        porUC.set(uc.codigo, { nome: uc.nome, tipos: [...porTipo.keys()] });
        for (const [tipo, turmas] of porTipo) {
            const rotulo = `${uc.codigo}|${tipo}`;
            grupos.push({ rotulo, nome: uc.nome, tipo, curso: { nome: rotulo, opcoes: turmas.map(t => ({ codigo: t.codigo, eventos: t.eventos, turma: t })) } });
        }
    }
    const vazio = { escolhas: /** @type {Escolha[]} */ ([]), sobreposicoes: /** @type {Sobreposicao[]} */ ([]), config: null, excluidas };
    if (grupos.length === 0) return { estado: 'vazia', ...vazio };
    const combinacoes = grupos.reduce((n, g) => n * g.curso.opcoes.length, 1);
    if (combinacoes > LIMITE_DE_COMBINACOES) return { estado: 'demasiado-grande', combinacoes, ...vazio };

    const melhor = otimizarOpcoes(grupos.map(g => g.curso), inscritas, preferencias);
    /** @type {{ g: typeof grupos[number], turma: any, motivos: string[] }[]} */
    const escolhidas = melhor.opcoes.map((o, i) => {
        const g = grupos[i];
        return { g, turma: g.curso.opcoes[o.indice].turma, motivos: o.motivos.slice() };
    });
    /** @type {Escolha[]} */
    const escolhas = escolhidas.map(({ g, turma, motivos }) => ({ uc: g.nome, tipo: g.tipo, codigo: turma.codigo, horario: turma.horario, vagas: turma.vagas, estado: turma.estado, motivos }));

    // As sobreposições são recontadas aqui, par a par, em vez de se confiar só na contagem do otimizador.
    /** @type {Sobreposicao[]} */
    const sobreposicoes = [];
    const rotuloDe = (/** @type {typeof escolhidas[number]} */ e) => `${e.g.nome} ${e.turma.codigo}`;
    escolhidas.forEach((x, i) => {
        for (const y of escolhidas.slice(i + 1)) {
            for (const c of conflitos(x.turma.eventos, y.turma.eventos)) sobreposicoes.push({ a: rotuloDe(x), b: rotuloDe(y), dia: c.dia, horaA: c.horaA, horaB: c.horaB, vezes: c.vezes, primeira: c.primeira });
        }
        for (const c of conflitos(x.turma.eventos, inscritas)) sobreposicoes.push({ a: rotuloDe(x), b: c.nomeB.trim(), dia: c.dia, horaA: c.horaA, horaB: c.horaB, vezes: c.vezes, primeira: c.primeira });
    });
    if (sobreposicoes.length > 0) return { estado: 'recusada', pontuacao: melhor.pontuacao, escolhas, sobreposicoes, config: null, excluidas };

    const unidadesCurriculares = [...porUC.entries()].map(([codigo, { nome, tipos }]) => {
        const turmasDe = (/** @type {string} */ tipo) => escolhidas.filter(e => e.g.rotulo === `${codigo}|${tipo}`).map(e => e.turma.codigo);
        return tipos.length === 1 ? { nome, opcoes: turmasDe(tipos[0]) } : { nome, perfis: Object.fromEntries(tipos.map(tipo => [tipo, turmasDe(tipo)])) };
    });
    return { estado: 'ok', pontuacao: melhor.pontuacao, escolhas, sobreposicoes, config: { unidadesCurriculares }, excluidas };
}

module.exports = { propostaDeTurmas, LIMITE_DE_COMBINACOES };
