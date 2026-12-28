// R568 (D502): junta ao estado do ecrã o que o núcleo publica em tempo real (`src/painel.js`). Puro: sem React, sem disco. O que o núcleo não sabe fica
// `null` e o ecrã diz «sem dados»; nada se inventa.
import { ESTADOS_DEMO } from './dados-demo.js';

/** As etapas do canal ao vivo, como se escrevem na lista dos alvos (até 11 colunas). As que faltam aqui já se veem pelo estado da cadeira. */
const ETAPA = { fila: 'na fila', lista: 'a ler', abrir: 'a abrir', fechada: 'por abrir', marcar: 'a marcar', gravar: 'a gravar', confirmar: 'a confirmar' };
const FEITO = new Set(['assegurado', 'simulado']);

/** «TP1 + PL2»: as turmas que contam de uma cadeira. */
export const turmasDe = cadeira => (cadeira?.escolhas ?? []).map(e => e.turma).filter(Boolean).join(' + ');
/** As vagas de uma cadeira: as da turma com menos. `null` quando nenhuma se conhece. */
export function vagasDe(cadeira) {
    const lidas = (cadeira?.escolhas ?? []).map(e => e.vagas).filter(Number.isFinite);
    return lidas.length ? Math.min(...lidas) : null;
}

/**
 * As cadeiras da configuração entram na lista dos alvos mesmo antes de o agendador escrever o estado delas, pela ordem da configuração, e cada alvo leva
 * a sua `cadeira` (turmas, vagas, alternativas) e a `etapa` em curso.
 * @param {any} estado o estado do ecrã @param {any} painel o que o `criarPainel()` devolveu, ou `null`
 */
export function juntarPainel(estado, painel) {
    if (!painel?.cadeiras?.length) return { ...estado, painel: painel ?? null };
    const escolhido = estado.alvos[estado.selecionado ?? -1]?.nome;
    const vivo = painel.aoVivo?.ativo === true;
    const daConfig = painel.cadeiras.map(cadeira => {
        const alvo = estado.alvos.find(a => a.nome === cadeira.nome) ?? { nome: cadeira.nome, simbolo: '○', estado: 'em mira', detalhe: turmasDe(cadeira) ? `turma ${turmasDe(cadeira)}` : '' };
        return { ...alvo, cadeira, etapa: vivo ? ETAPA[cadeira.etapa] ?? null : null };
    });
    const alvos = [...daConfig, ...estado.alvos.filter(a => !painel.cadeiras.some(c => c.nome === a.nome))];
    const achado = alvos.findIndex(a => a.nome === escolhido);
    return { ...estado, painel, alvos, selecionado: Math.max(0, achado), contagem: `${alvos.filter(a => FEITO.has(a.estado)).length}/${alvos.length}` };
}

const SIGLAS = ['AL', 'PII', 'BD', 'RC', 'SO'];
const HORARIO = [['seg 09:00–11:00', [['seg', '09:00', '11:00'], ['qui', '09:00', '11:00']]], ['ter 11:00–13:00', [['ter', '11:00', '13:00']]], ['sex 14:00–16:00', [['sex', '14:00', '16:00']]],
    ['qua 09:00–11:00', [['qua', '09:00', '11:00']]], ['ter 16:00–18:00', [['ter', '16:00', '18:00']]]];
const TURMAS = [['TP2', ['TP1', 'TP4'], 14], ['T1', ['T2'], 4], ['PL3', ['PL4'], 19], ['TP1', ['TP2'], 1], ['T2', [], 13]];

/** O painel de um dos estados fixos do modelo (`--demo` e a demonstração do primeiro arranque): dados de exemplo, os mesmos nomes e turmas. */
export function painelDeDemonstracao(estado) {
    if (!estado.alvos.length) return null;
    const nomes = ESTADOS_DEMO[0].alvos.map(a => a.nome);
    const amostras = Array.from({ length: 60 }, (_, i) => ({ em: '', estado: 200, ms: Math.round(78 + 20 * Math.sin(i / 3.1) + 13 * Math.sin(i / 1.3) + (i % 17 === 0 ? 55 : 0)) }));
    return {
        configuracao: 'ok', aberturas: [], leitura: null, verificacaoDiaria: null, medidas: {},
        agendador: { desvioRelogioMs: estado.id === 'verificacao' ? 3200 : 12, incertezaRelogioMs: 8, verificacoes: [] },
        aoVivo: { ativo: true, ensaio: false, origem: 'inscrever', ligacao: { pedidos: 128, recusados: 0, falhados: 0, ultimaMs: 84, medianaMs: 81, minimaMs: 48, maximaMs: 163, ritmo: 'maximo', amostras } },
        cadeiras: nomes.map((nome, i) => ({
            nome, sigla: SIGLAS[i], etapa: null, tempos: {},
            escolhas: [{ tipo: null, turma: TURMAS[i][0], alternativas: TURMAS[i][1], vagas: TURMAS[i][2], vagasEm: null, alternativasVagas: Object.fromEntries(TURMAS[i][1].map(t => [t, 9])), horario: HORARIO[i][0] }]
        })),
        semana: { aulas: nomes.flatMap((_, i) => HORARIO[i][1].map(([dia, inicio, fim]) => ({ dia, inicio, fim, fixa: false, rotulo: `${SIGLAS[i]} ${TURMAS[i][0]}` }))), alternam: [], semHorario: [] }
    };
}
