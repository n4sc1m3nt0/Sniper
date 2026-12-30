// R584 (D519): o screensaver. Os painéis do sniper com as sete animações do uso real (R583, D518) sempre a correr, cada painel ao seu ritmo e em padrões. Puro: o ecrã inteiro sai do
// instante `ms`. Os dados são de exemplo, os da demonstração. As animações não se escrevem aqui: mudam os dados, e o que mudou descobre-se como no uso real (`acontecimentos`).
import { acontecimentos, animacaoEm, DURACAO_MS, retratoDe } from './animacoes.js';
import { DIA, GUIAO, consolaDe, ligacaoCom, registoEm } from './ciclo-da-demonstracao.js';
import { juntarPainel } from './dados-dos-paineis.js';
import { DIA_H, HORA_H, PONTOS, depois, estadoDaCli } from './demonstracao.js';

/** A dez minutos da hora H, ou menos: o ecrã mostra tudo, sem demora. @param {any} estado */
function pertoDaHoraH(estado) {
    const conta = /^T-(\d+):(\d{2}):(\d{2})$/.exec(estado.contador);
    return Boolean(estado.janela || (conta && Number(conta[1]) * 3600 + Number(conta[2]) * 60 + Number(conta[3]) <= 600));
}
/** Uma inscrição a correr. @param {any} estado */
const aInscrever = estado => Boolean(estado.painel?.aoVivo?.ativo && estado.painel.aoVivo.origem === 'inscrever');
/** Quando a sequência de arranque (R586) não corre. @param {any} estado */
export const semArranque = estado => pertoDaHoraH(estado) || aInscrever(estado);

/** Porque não pode abrir (ou tem de fechar), numa frase; `null` se pode. @param {any} estado o que o sniper mostra agora @param {{ semMovimento?: boolean, deExemplo?: boolean }} [opcoes] */
export function motivoParaNaoAbrir(estado, { semMovimento = false, deExemplo = false } = {}) {
    const NAO = 'O screensaver está indisponível';
    if (semMovimento) return `${NAO} com o movimento desligado (--no-motion).`;
    if (deExemplo) return null; // sem conta, o que está à vista é a demonstração: não há hora H nem avisos
    if (pertoDaHoraH(estado)) return `${NAO} perto da hora H.`;
    if (aInscrever(estado)) return `${NAO} durante uma inscrição.`;
    return ['aviso', 'vermelho'].includes(estado.selo?.tom) ? `${NAO} com um aviso por resolver: ${estado.titulo}.` : null;
}

const SIGLAS = ['CA', 'CB', 'CC', 'CD', 'CE'], BASE = estadoDaCli(DIA, GUIAO[0]), TURMAS = Object.fromEntries(BASE.painel.cadeiras.map(c => [c.sigla, c.escolhas[0].turma]));
/** Um horário cheio, em que a cadeira de cada bloco sai do lugar dele. `ordem`: as cadeiras que ficam confirmadas de cada vez. */
const padrao = (ordem, siglaEm) => ({ ordem, aulas: ['seg', 'ter', 'qua', 'qui', 'sex'].flatMap((dia, d) => [['09:00', '11:00'], ['11:00', '13:00'], ['14:00', '16:00'], ['16:00', '18:00']].map(([inicio, fim], k) => { const s = SIGLAS[siglaEm(d, k)]; return { dia, inicio, fim, fixa: false, rotulo: `${s} ${TURMAS[s]}` }; })) });
export const PADROES = {
    diagonais: padrao(SIGLAS.map(s => [s]), (d, k) => (d + k) % 5),
    xadrez: padrao([['CA', 'CC', 'CE'], ['CB', 'CD']], (d, k) => ((d + k) % 2 ? [1, 3][(d + k * 3) % 4 > 1 ? 1 : 0] : [0, 2, 4][(d + k * 2) % 3])),
    colunas: padrao(SIGLAS.map(s => [s]), d => d)
};

/** O ritmo de cada painel. Não são múltiplos uns dos outros, para os painéis não andarem a compasso. */
const GRUPO_MS = 1200, EM_CURSO_MS = 480, VAZIA_MS = 400, CHEIA_MS = 1100, VAGAS_MS = 700, CONTA_MS = 1000, ETAPA_MS = 620, VERIFICA_MS = 830, TECLA_MS = 240, ALVO_MS = 1130;
const ETAPAS = ['abrir', 'marcar', 'gravar', 'confirmar'], TEMPOS = [...ETAPAS, 'confirmada'];

const NA_SEMANA = Object.values(PADROES).map(p => ({ ...p, dura: VAZIA_MS + p.ordem.length * GRUPO_MS + CHEIA_MS })), VOLTA_DA_SEMANA = NA_SEMANA.reduce((n, p) => n + p.dura, 0);
/** O padrão à vista, as cadeiras confirmadas e a etapa das que estão em curso; `desde`: quando se confirmou o último grupo. */
function semanaEm(ms) {
    let t = ms % VOLTA_DA_SEMANA, k = 0;
    while (t >= NA_SEMANA[k].dura) t -= NA_SEMANA[k++].dura;
    const { ordem, aulas } = NA_SEMANA[k], dentro = t - VAZIA_MS, grupo = Math.floor(dentro / GRUPO_MS), noGrupo = dentro - grupo * GRUPO_MS;
    const feitas = Math.max(0, Math.min(ordem.length, grupo + (noGrupo >= EM_CURSO_MS ? 1 : 0))), aGravar = dentro >= 0 && grupo < ordem.length && noGrupo < EM_CURSO_MS ? ordem[grupo] : [];
    return { aulas, confirmadas: new Set(ordem.slice(0, feitas).flat()), aGravar: new Set(aGravar), etapa: ETAPAS[Math.floor(noGrupo / EM_CURSO_MS * 4)], desde: ms - t + VAZIA_MS + (feitas - 1) * GRUPO_MS + EM_CURSO_MS };
}

/** A contagem passa por T-60, T-10 e T-2, com um segundo antes e um depois. */
const CONTAS = [3600, 600, 120].flatMap((ponto, i) => [1, 0, -1].map(s => ({ falta: ponto + s, feitos: s > 0 ? i : i + 1 })));
const contar = s => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
/** As vagas em onda: cada turma um pouco atrás da anterior. */
const vagasEm = (ms, k) => 12 + Math.round(11 * Math.sin(Math.floor(ms / VAGAS_MS) * 0.55 - k * 0.5));
/** Os tempos da sequência: cada cadeira começa uma etapa depois da anterior; com todas prontas, espera-se um pouco e recomeça. */
function sequenciaEm(ms, cadeiras) {
    const passo = Math.floor(ms / ETAPA_MS) % 12, em = n => `${DIA_H}T${HORA_H}:${String(n).padStart(2, '0')}.000Z`;
    return cadeiras.map((c, i) => ({ nome: c.nome, tempos: Object.fromEntries(TEMPOS.slice(0, Math.max(0, passo + 1 - i)).map((etapa, j) => [etapa, em(i + j)])) }));
}
/** As respostas da ligação, em ondas que percorrem a escala do verde ao vermelho. */
const respostaEm = n => Math.round(60 * 30 ** (0.5 + 0.5 * Math.sin(n / 7) * Math.cos(n / 19)));
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'e', 'i', 'c', 'r', 'd', '/', '?', '↑', 'Ctrl+C'];

/** O estado no instante `ms`, por animar. */
function dadosEm(ms) {
    const semana = semanaEm(ms), conta = CONTAS[Math.floor(ms / CONTA_MS) % CONTAS.length], verificada = Math.floor(ms / VERIFICA_MS) % (BASE.prontidao.length + 1), agora = depois(`${HORA_H}:00`, -conta.falta);
    let k = 0;
    const cadeiras = BASE.painel.cadeiras.map(c => ({ ...c, etapa: semana.aGravar.has(c.sigla) ? semana.etapa : null, escolhas: c.escolhas.map(e => ({ ...e, vagasEm: `${DIA_H}T${agora}.000Z`, vagas: vagasEm(ms, k++), alternativasVagas: Object.fromEntries(e.alternativas.map(t => [t, vagasEm(ms, k++)])) })) }));
    const alvos = BASE.alvos.map((a, i) => { const { cadeira, etapa, passo, ...simples } = a; return semana.confirmadas.has(SIGLAS[i]) ? { ...simples, simbolo: '✓', estado: 'assegurado', detalhe: `turma ${TURMAS[SIGLAS[i]]}` } : simples; });
    return juntarPainel({
        ...BASE, demonstracao: true, emCiclo: true, screensaver: true, janela: false, selo: { tom: 'dados', texto: 'EXEMPLO' }, titulo: 'Dados de exemplo', subtitulo: 'Qualquer tecla ou clique volta ao sniper.', agora, hora: agora.slice(0, 5),
        contador: `T-${contar(conta.falta)}`, contagem: `${semana.confirmadas.size}/${SIGLAS.length}`, pontos: BASE.pontos.map((p, i) => ({ ...p, feito: i < conta.feitos })), situacao: ['A aguardar a abertura', PONTOS[conta.feitos] ? `próximo ponto: ${PONTOS[conta.feitos].join(' às ')}` : 'sem mais pontos de controlo'], alvos, selecionado: Math.floor(ms / ALVO_MS) % SIGLAS.length,
        prontidao: BASE.prontidao.map((p, i) => ({ ...p, ok: i < verificada ? true : null, ...(i === verificada ? { aVerificar: true } : {}) }))
    }, { ...BASE.painel, cadeiras, semana: { ...BASE.painel.semana, aulas: semana.aulas }, aoVivo: { ...BASE.painel.aoVivo, ativo: true, origem: 'leitura', cadeiras: sequenciaEm(ms, cadeiras) } });
}

/** O que mudou no instante `t`, como no uso real: o ecrã de antes comparado com o de depois. Guarda os últimos, porque cada um serve para várias imagens. */
const lembrados = new Map();
function acontecimentosEm(t) {
    if (!lembrados.has(t)) {
        if (lembrados.size > 40) lembrados.delete(lembrados.keys().next().value);
        lembrados.set(t, acontecimentos(retratoDe(dadosEm(t - 1)), retratoDe(dadosEm(t))).map(a => ({ ...a, inicio: t })));
    }
    return lembrados.get(t);
}

/** O ecrã do screensaver no instante `ms`, pronto a desenhar. @param {number} ms */
export function estadoDoScreensaver(ms) {
    const dados = dadosEm(ms), registo = registoEm(ms), daTecla = Math.floor(ms / TECLA_MS);
    const instantes = [...new Set([...[CONTA_MS, VAGAS_MS, ETAPA_MS].flatMap(cada => { const ultimo = Math.floor(ms / cada) * cada; return [ultimo, ultimo - cada]; }), semanaEm(ms).desde])].filter(t => t > 0 && t <= ms && ms - t < DURACAO_MS.contagem);
    const vivos = [...instantes.flatMap(acontecimentosEm), { tipo: 'tecla', chave: TECLAS[daTecla % TECLAS.length], inicio: daTecla * TECLA_MS }];
    const estado = { ...dados, registo, consola: consolaDe(registo), painel: { ...dados.painel, aoVivo: { ...dados.painel.aoVivo, ligacao: ligacaoCom(dados.painel.aoVivo.ligacao, ms, respostaEm) } } };
    return { ...estado, animacao: animacaoEm(vivos, estado, ms) };
}
