'use strict';
/**
 * P3 (C3.11, `docs/DESIGN-iA.md`): as cadeias de recurso. Quando a 1.ª opção de uma UC esgota, o bot tenta a 2.ª, e assim por diante; por isso
 * qualquer opção de uma UC pode acabar ao mesmo tempo que qualquer opção de outra. O `verificar` só comparava as opções seguintes com as
 * 1.ªs opções das outras UCs; aqui compara-se TODAS contra TODAS, e cada opção contra as aulas já inscritas.
 *
 * Pura: recebe dados lidos e devolve dados; não lê ficheiros nem abre o site. Não decide nada (a ordem das opções continua a ser do config).
 * Uma opção sem aulas no feed não se pode verificar: a cadeia não é dada como segura (falha fechado, regra 4 do espírito do projeto).
 */
const { conflitos, normalizar, tipoTurma } = require('./horarios');
const { comNomesNormalizados, chave } = require('./choques');

/**
 * @typedef {{ codigo: string, eventos: any[] }} OpcaoLida
 * @typedef {{ nome: string, opcoes: OpcaoLida[] }} UCLida  `nome` como o feed o escreve (normalizado)
 * @typedef {{ uc: string, codigo: string, posicao: number }} Elo  `posicao` conta desde 1 (a 1.ª opção é a 1)
 */

/**
 * @param {UCLida[]} dados
 * @param {any[]} inscritas aulas já inscritas (do feed, com `uc`, `turma`, `titulo`, `inicio`, `fim`)
 * @param {import('./choques').Choques | null} [choques] R557: os que o bot já sabe evitar à hora não são um problema; entre duas 1.ªs opções continuam a ser
 */
function cadeiasDeRecurso(dados, inscritas = [], choques = null) {
    const evitados = choques && comNomesNormalizados(choques);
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
                    if (idx + jdx > 0 && evitados?.get(chave(normalizar(d.nome), o.codigo))?.has(chave(normalizar(outro.nome), p.codigo))) return;
                    for (const c of conflitos(o.eventos, p.eventos)) {
                        combinacoes.push({ a: elo, b: { uc: outro.nome, codigo: p.codigo, posicao: jdx + 1 }, dia: c.dia, horaA: c.horaA, horaB: c.horaB, vezes: c.vezes, primeira: c.primeira });
                    }
                });
            }
        });
    });

    return { seguro: combinacoes.length === 0 && contraInscritas.length === 0 && semAulas.length === 0, combinacoes, contraInscritas, semAulas };
}

/**
 * P3b: retira as opções que criam uma cadeia com sobreposições, até nenhuma restar. Nunca retira a 1.ª opção de uma UC (se duas 1.ªs opções se
 * sobrepõem não há poda que valha: é uma recusa da proposta). Entre duas opções que se sobrepõem retira a de posição mais tardia; em empate, a da
 * UC seguinte. A ordem das que ficam não muda.
 * @param {UCLida[]} grupos
 * @returns {{ grupos: UCLida[], retiradas: { nome: string, codigo: string, posicao: number, comNome: string, comCodigo: string }[] }}
 */
function podarCadeias(grupos) {
    const original = new Map(grupos.map(g => [g.nome, g.opcoes.map(o => o.codigo)]));
    let atual = grupos.map(g => ({ nome: g.nome, opcoes: g.opcoes.slice() }));
    /** @type {{ nome: string, codigo: string, posicao: number, comNome: string, comCodigo: string }[]} */
    const retiradas = [];
    for (;;) {
        const par = cadeiasDeRecurso(atual, []).combinacoes.find(c => c.a.posicao > 1 || c.b.posicao > 1);
        if (!par) break;
        // Posições originais: depois de uma retirada as seguintes sobem uma casa e a comparação deixava de ser justa.
        const pos = (/** @type {Elo} */ e) => (original.get(e.uc) ?? []).indexOf(e.codigo) + 1;
        const vitimaEhA = pos(par.b) === 1 || (pos(par.a) > 1 && pos(par.a) > pos(par.b));
        const [v, w] = vitimaEhA ? [par.a, par.b] : [par.b, par.a];
        atual = atual.map(g => (g.nome === v.uc ? { nome: g.nome, opcoes: g.opcoes.filter(o => o.codigo !== v.codigo) } : g));
        retiradas.push({ nome: v.uc, codigo: v.codigo, posicao: (original.get(v.uc) ?? []).indexOf(v.codigo) + 1, comNome: w.uc, comCodigo: w.codigo });
    }
    return { grupos: atual, retiradas };
}

module.exports = { cadeiasDeRecurso, podarCadeias };
