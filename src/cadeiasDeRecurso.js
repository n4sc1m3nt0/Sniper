'use strict';
/**
 * P3 (C3.11, `docs/DESIGN-iA.md`): as cadeias de recurso. Quando a 1.ª opção de uma UC esgota, o bot tenta a 2.ª, e assim por diante; por isso
 * qualquer opção de uma UC pode acabar ao mesmo tempo que qualquer opção de outra. O `verificar` só comparava as opções seguintes com as
 * 1.ªs opções das outras UCs; aqui compara-se TODAS contra TODAS, e cada opção contra as aulas já inscritas.
 *
 * Pura: recebe dados lidos e devolve dados; não lê ficheiros nem abre o site. Não decide nada (a ordem das opções continua a ser do config).
 * Uma opção sem aulas no feed não se pode verificar: a cadeia não é dada como segura (falha fechado, regra 4 do espírito do projeto).
 */
const { conflitos, tipoTurma } = require('./horarios');

/**
 * @typedef {{ codigo: string, eventos: any[] }} OpcaoLida
 * @typedef {{ nome: string, opcoes: OpcaoLida[] }} UCLida  `nome` como o feed o escreve (normalizado)
 * @typedef {{ uc: string, codigo: string, posicao: number }} Elo  `posicao` conta desde 1 (a 1.ª opção é a 1)
 */

/**
 * @param {UCLida[]} dados
 * @param {any[]} inscritas aulas já inscritas (do feed, com `uc`, `turma`, `titulo`, `inicio`, `fim`)
 */
function cadeiasDeRecurso(dados, inscritas = []) {
    /** @type {(Elo & { a?: never })[]} */
    const semAulas = [];
    /** @type {{ a: Elo, b: Elo, dia: string, horaA: string, horaB: string, vezes: number, primeira: string }[]} */
    const combinacoes = [];
    /** @type {(Elo & { com: string, dia: string, horaA: string, horaB: string, vezes: number, primeira: string })[]} */
    const contraInscritas = [];

    dados.forEach((d, i) => {
        d.opcoes.forEach((o, idx) => {
            const elo = { uc: d.nome, codigo: o.codigo, posicao: idx + 1 };
            if (o.eventos.length === 0) { semAulas.push(elo); return; }
            // A aula inscrita da própria UC e do mesmo tipo é a que esta opção vai substituir: não conta.
            const tipo = tipoTurma(o.codigo);
            const outras = inscritas.filter(e => e.uc !== d.nome || tipoTurma(e.turma) !== tipo);
            for (const c of conflitos(o.eventos, outras)) {
                contraInscritas.push({ ...elo, com: c.nomeB.trim(), dia: c.dia, horaA: c.horaA, horaB: c.horaB, vezes: c.vezes, primeira: c.primeira });
            }
            // Só as UCs seguintes: cada par de UCs é visto uma vez.
            for (const outro of dados.slice(i + 1)) {
                outro.opcoes.forEach((p, jdx) => {
                    if (p.eventos.length === 0) return;
                    for (const c of conflitos(o.eventos, p.eventos)) {
                        combinacoes.push({ a: elo, b: { uc: outro.nome, codigo: p.codigo, posicao: jdx + 1 }, dia: c.dia, horaA: c.horaA, horaB: c.horaB, vezes: c.vezes, primeira: c.primeira });
                    }
                });
            }
        });
    });

    return { seguro: combinacoes.length === 0 && contraInscritas.length === 0 && semAulas.length === 0, combinacoes, contraInscritas, semAulas };
}

module.exports = { cadeiasDeRecurso };
