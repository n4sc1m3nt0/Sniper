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

/**
 * Procura a combinação com menos conflitos; só depois compara a pontuação de preferências.
 * @param {CursoHorario[]} cursos
 * @param {EventoHorario[]} [inscritas]
 * @param {PreferenciasHorario} [preferenciasHorario]
 */
function otimizarOpcoes(cursos, inscritas = [], preferenciasHorario = {}) {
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

module.exports = { otimizarOpcoes };
