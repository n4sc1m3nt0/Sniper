const { conflitos } = require('./horarios');

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const PESOS_POR_OMISSAO = { diaLivre: 10, foraJanela: 5, ordemOpcoes: 1 };

/** @typedef {{ inicio: number, fim: number, uc?: string, turma?: string }} EventoHorario */
/** @typedef {{ codigo: string, eventos: EventoHorario[] }} OpcaoTurma */
/** @typedef {{ nome: string, opcoes: OpcaoTurma[] }} CursoHorario */
/** @typedef {{ opcoes: any[], conflitos: number, preferencia: number, pontuacao: number }} Solucao */
/** @typedef {{ diasLivres?: string[], janelasPreferidas?: Array<{ inicio: string, fim: string }>, pesos?: { diaLivre?: number, foraJanela?: number, ordemOpcoes?: number } }} PreferenciasHorario */

function minutosHora(hora) {
    const m = /^(\d{2}):(\d{2})$/.exec(hora || '');
    return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}

function pesosValidos(preferencias) {
    const pesos = { ...PESOS_POR_OMISSAO, ...(preferencias.pesos || {}) };
    for (const chave of Object.keys(PESOS_POR_OMISSAO)) {
        if (!Number.isFinite(pesos[chave]) || pesos[chave] < 0) throw new Error(`Peso inválido em preferenciasHorario.pesos.${chave}.`);
    }
    return pesos;
}

function penalidadeHorario(eventos, preferencias, pesos) {
    let pontuacao = 0;
    const motivos = [];
    const diasLivres = new Set(preferencias.diasLivres || []);
    const janelas = (preferencias.janelasPreferidas || []).map(j => ({ inicio: minutosHora(j.inicio), fim: minutosHora(j.fim) }));
    for (const evento of eventos || []) {
        if (Number.isFinite(evento.inicio)) {
            const dia = DIAS[new Date(evento.inicio * 60000).getUTCDay()];
            if (diasLivres.has(dia)) {
                pontuacao += pesos.diaLivre;
                motivos.push(`aula num dia livre (${dia})`);
            }
        }
        if (janelas.length && Number.isFinite(evento.inicio) && Number.isFinite(evento.fim)) {
            const inicio = new Date(evento.inicio * 60000).getUTCHours() * 60 + new Date(evento.inicio * 60000).getUTCMinutes();
            const fim = new Date(evento.fim * 60000).getUTCHours() * 60 + new Date(evento.fim * 60000).getUTCMinutes();
            if (!janelas.some(j => j.inicio !== null && j.fim !== null && j.inicio <= inicio && fim <= j.fim)) {
                pontuacao += pesos.foraJanela;
                motivos.push('fora das janelas preferidas');
            } else motivos.push('dentro de janela preferida');
        }
    }
    return { pontuacao, motivos };
}

/** Valida as preferências (lança o mesmo erro de sempre) e devolve os pesos. */
function validarPreferencias(preferenciasHorario) {
    const pesos = pesosValidos(preferenciasHorario);
    const diasValidos = new Set(DIAS);
    for (const dia of preferenciasHorario.diasLivres || []) {
        if (!diasValidos.has(dia)) throw new Error(`Dia livre inválido: ${dia}.`);
    }
    for (const janela of preferenciasHorario.janelasPreferidas || []) {
        const inicioJanela = minutosHora(janela.inicio);
        const fimJanela = minutosHora(janela.fim);
        if (inicioJanela === null || fimJanela === null || inicioJanela >= fimJanela) {
            throw new Error('Cada janela preferida precisa de início e fim válidos, com início anterior ao fim.');
        }
    }
    return pesos;
}

/**
 * Pesquisa exaustiva (sem poda): a que existia até à R282. Fica como oráculo dos testes da P2b; `otimizarOpcoes` tem de dar a mesma saída.
 * @param {CursoHorario[]} cursos
 * @param {EventoHorario[]} [inscritas]
 * @param {PreferenciasHorario} [preferenciasHorario]
 */
function otimizarOpcoesExaustivo(cursos, inscritas = [], preferenciasHorario = {}) {
    const pesos = validarPreferencias(preferenciasHorario);
    /** @type {Solucao | null} */
    let melhor = null;
    const escolha = [];

    function percorrer(indice, selecionadas, totalConflitos, preferencia, pontuacao) {
        if (indice === cursos.length) {
            const candidato = { opcoes: [...escolha], conflitos: totalConflitos, preferencia, pontuacao };
            if (!melhor || candidato.conflitos < melhor.conflitos ||
                (candidato.conflitos === melhor.conflitos && candidato.pontuacao < melhor.pontuacao)) melhor = candidato;
            return;
        }

        const curso = cursos[indice];
        const opcoesValidas = curso.opcoes.filter(opcao => Array.isArray(opcao.eventos) && opcao.eventos.length > 0);
        if (!opcoesValidas.length) {
            escolha.push({ uc: curso.nome, codigo: null, indice: -1, semEventos: true, motivos: ['sem eventos no feed'] });
            percorrer(indice + 1, selecionadas, totalConflitos + 1000, preferencia + 1000, pontuacao + 1000);
            escolha.pop();
            return;
        }

        for (const opcao of opcoesValidas) {
            const conflitosExistentes = conflitos(opcao.eventos, inscritas).length;
            let conflitosSelecionadas = 0;
            for (const anterior of selecionadas) conflitosSelecionadas += conflitos(opcao.eventos, anterior.eventos).length;
            const indiceOriginal = curso.opcoes.indexOf(opcao);
            const horario = penalidadeHorario(opcao.eventos, preferenciasHorario, pesos);
            const custoOrdem = indiceOriginal * pesos.ordemOpcoes;
            const motivos = [`${indiceOriginal + 1}.ª opção`, ...horario.motivos];
            escolha.push({ uc: curso.nome, codigo: opcao.codigo, indice: indiceOriginal, semEventos: false, motivos });
            percorrer(indice + 1, [...selecionadas, opcao], totalConflitos + conflitosExistentes + conflitosSelecionadas,
                preferencia + indiceOriginal, pontuacao + custoOrdem + horario.pontuacao);
            escolha.pop();
        }
    }

    percorrer(0, [], 0, 0, 0);
    // `melhor` só é atribuído dentro de `percorrer`; o TypeScript não vê essa escrita e estreita-o para `null`.
    const encontrado = /** @type {Solucao | null} */ (melhor);
    if (!encontrado) return { opcoes: [], conflitos: 0, preferencia: 0, pontuacao: 0, semConflitos: true };
    return { ...encontrado, semConflitos: encontrado.conflitos === 0 };
}

/**
 * P2b (D278): procura com poda. Percorre as combinações pela mesma ordem da exaustiva; corta um ramo quando o que já custa, somado ao mínimo que
 * cada grupo que falta ainda tem de custar, não bate (conflitos e depois pontuação) a melhor solução já achada. Os custos só crescem, por isso o corte
 * nunca perde uma solução estritamente melhor; e como a exaustiva só troca de melhor com «estritamente menor», o desempate (a primeira achada) é o mesmo.
 * Os conflitos entre duas turmas calculam-se uma vez (cache por par).
 * @param {CursoHorario[]} cursos
 * @param {EventoHorario[]} [inscritas]
 * @param {PreferenciasHorario} [preferenciasHorario]
 * @returns {{ resultado: any, nos: number }} `nos`: quantas vezes entrou num nível (só para medir a poda)
 */
function otimizarComEstatistica(cursos, inscritas = [], preferenciasHorario = {}) {
    const pesos = validarPreferencias(preferenciasHorario);
    const n = cursos.length;

    // Por grupo: as opções com eventos, com o custo que não depende das outras escolhas calculado uma vez.
    const grupos = cursos.map(curso => {
        const validas = curso.opcoes.filter(opcao => Array.isArray(opcao.eventos) && opcao.eventos.length > 0).map(opcao => {
            const indiceOriginal = curso.opcoes.indexOf(opcao);
            const horario = penalidadeHorario(opcao.eventos, preferenciasHorario, pesos);
            return {
                opcao, indiceOriginal,
                conflitosExistentes: conflitos(opcao.eventos, inscritas).length,
                custoPontuacao: indiceOriginal * pesos.ordemOpcoes + horario.pontuacao,
                motivos: [`${indiceOriginal + 1}.ª opção`, ...horario.motivos]
            };
        });
        return { nome: curso.nome, validas };
    });

    // Mínimos que cada grupo ainda tem de somar, acumulados de trás para a frente (um grupo sem opções soma sempre 1000).
    const minimoConflitos = new Array(n + 1).fill(0), minimoPontuacao = new Array(n + 1).fill(0);
    for (let i = n - 1; i >= 0; i--) {
        const v = grupos[i].validas;
        minimoConflitos[i] = minimoConflitos[i + 1] + (v.length ? Math.min(...v.map(o => o.conflitosExistentes)) : 1000);
        minimoPontuacao[i] = minimoPontuacao[i + 1] + (v.length ? Math.min(...v.map(o => o.custoPontuacao)) : 1000);
    }

    // Conflitos entre uma turma de um grupo mais tarde e uma de um grupo mais cedo; a ordem dos argumentos é a da exaustiva (o resultado não é simétrico).
    const cache = new Map();
    function entre(tarde, cedo) {
        const chave = `${tarde.grupo}.${tarde.indiceOriginal}|${cedo.grupo}.${cedo.indiceOriginal}`;
        let c = cache.get(chave);
        if (c === undefined) { c = conflitos(tarde.opcao.eventos, cedo.opcao.eventos).length; cache.set(chave, c); }
        return c;
    }

    /** @type {Solucao | null} */
    let melhor = null;
    let nos = 0;
    const escolha = [];

    function percorrer(indice, selecionadas, totalConflitos, preferencia, pontuacao) {
        nos++;
        if (melhor) {
            const minC = totalConflitos + minimoConflitos[indice], minP = pontuacao + minimoPontuacao[indice];
            if (minC > melhor.conflitos || (minC === melhor.conflitos && minP >= melhor.pontuacao)) return;
        }
        if (indice === n) {
            const candidato = { opcoes: [...escolha], conflitos: totalConflitos, preferencia, pontuacao };
            if (!melhor || candidato.conflitos < melhor.conflitos ||
                (candidato.conflitos === melhor.conflitos && candidato.pontuacao < melhor.pontuacao)) melhor = candidato;
            return;
        }

        const { nome, validas } = grupos[indice];
        if (!validas.length) {
            escolha.push({ uc: nome, codigo: null, indice: -1, semEventos: true, motivos: ['sem eventos no feed'] });
            percorrer(indice + 1, selecionadas, totalConflitos + 1000, preferencia + 1000, pontuacao + 1000);
            escolha.pop();
            return;
        }

        for (const o of validas) {
            const atual = { grupo: indice, indiceOriginal: o.indiceOriginal, opcao: o.opcao };
            let conflitosSelecionadas = 0;
            for (const anterior of selecionadas) conflitosSelecionadas += entre(atual, anterior);
            escolha.push({ uc: nome, codigo: o.opcao.codigo, indice: o.indiceOriginal, semEventos: false, motivos: o.motivos });
            percorrer(indice + 1, [...selecionadas, atual], totalConflitos + o.conflitosExistentes + conflitosSelecionadas,
                preferencia + o.indiceOriginal, pontuacao + o.custoPontuacao);
            escolha.pop();
        }
    }

    percorrer(0, [], 0, 0, 0);
    // `melhor` só é atribuído dentro de `percorrer`; o TypeScript não vê essa escrita e estreita-o para `null`.
    const encontrado = /** @type {Solucao | null} */ (melhor);
    const resultado = encontrado
        ? { ...encontrado, semConflitos: encontrado.conflitos === 0 }
        : { opcoes: [], conflitos: 0, preferencia: 0, pontuacao: 0, semConflitos: true };
    return { resultado, nos };
}

/**
 * Procura a combinação com menos conflitos; só depois compara a pontuação de preferências (com poda; mesma saída que `otimizarOpcoesExaustivo`).
 * @param {CursoHorario[]} cursos
 * @param {EventoHorario[]} [inscritas]
 * @param {PreferenciasHorario} [preferenciasHorario]
 */
function otimizarOpcoes(cursos, inscritas = [], preferenciasHorario = {}) {
    return otimizarComEstatistica(cursos, inscritas, preferenciasHorario).resultado;
}

module.exports = { otimizarOpcoes, otimizarOpcoesExaustivo, otimizarComEstatistica };
