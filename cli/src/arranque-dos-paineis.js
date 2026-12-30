// R586 (D521), R592 (D528): a sequência de arranque, como a de um carro antigo. Dá-se à chave e a corrente chega a um painel de cada vez, pela ordem do ecrã, e às teclas; cada um acende logo tudo o que tem: os algarismos em 88:88:88, as luzes de aviso, os blocos, as etapas,
// os interruptores e as teclas. Depois os ponteiros (o gráfico, as barras das vagas, a linha dos pontos de controlo) vão ao fim da escala e descem para o valor verdadeiro, enquanto as luzes se
// apagam uma a uma, até só ficarem as que devem estar acesas. Enquanto dura, o cabeçalho diz «AQUECIMENTO»: o que se vê não é o estado da conta. Não atrasa nada: o sniper já está a ler por
// baixo, e qualquer tecla acaba a sequência. A demonstração e o site começam da mesma maneira. Puro.
import { animacaoEm } from './animacoes.js';
import { RESPOSTA_MA_MS } from './curva.js';
import { chaveDasVagas, contagemDaHoraH } from './dados-dos-paineis.js';
import { algarismosARolar } from './paineis.js';

/** Quando se liga o primeiro painel, quanto demora a corrente a chegar ao último, quando os ponteiros sobem e chegam ao fim da escala, quando tudo começa a voltar ao normal, e quanto dura a sequência inteira. */
export const ACENDE_MS = 120, CORRENTE_MS = 640, SOBE_MS = 860, CHEGA_MS = 1550, VOLTA_MS = 1700, ARRANQUE_MS = 3200;
/** Ao fim deste tempo está tudo no lugar: o resto é uma folga, para o último instante já ser o ecrã verdadeiro. */
const NO_LUGAR_MS = 3050;
/** As luzes de aviso: em amarelo e, a partir daqui, em vermelho. */
const VERMELHO_MS = 800;
/** O título acende um instante antes do conteúdo; e o máximo entre dois painéis, quando são poucos. */
const TITULO_MS = 50, ENTRE_PAINEIS_MS = 110;
/** Quanto demora um bloco da semana a esvaziar-se, e a roda de um algarismo a chegar ao dela. */
const ESVAZIA_MS = 320, RODA_MS = 850;

const entre = v => Math.min(1, Math.max(0, v)), suave = x => { const p = entre(x); return p * p * (3 - 2 * p); };
/** Um ponteiro a assentar, de 0 a 1: passa um pouco do lugar e volta. */
const mola = p => (p >= 1 ? 1 : p <= 0 ? 0 : 1 - (1 - p) * Math.exp(-3.5 * p) * Math.cos(5 * p));
/** Até onde os ponteiros já subiram, de 0 a 1: arrancam devagar e aceleram. */
const sobe = ms => suave((ms - SOBE_MS) / (CHEGA_MS - SOBE_MS));
/** O mesmo, com o toque no fim da escala. */
const comToque = ms => sobe(ms) - (ms > CHEGA_MS && ms < VOLTA_MS ? 0.07 * Math.sin(Math.PI * (ms - CHEGA_MS) / (VOLTA_MS - CHEGA_MS)) : 0);
const assentaEm = ms => entre((ms - VOLTA_MS) / (NO_LUGAR_MS - VOLTA_MS));
/** Quando se apaga a luz `i` de `n`: uma a uma, até `ate`. */
const apagaEm = (i, n, ate = NO_LUGAR_MS) => VOLTA_MS + (i + 1) / n * (ate - VOLTA_MS);

/** Os painéis a que a corrente ainda não chegou no instante `ms`: `apagado`, ou `titulo` com o título aceso e o conteúdo por acender. @param {number} ms @param {number[]} ordem os painéis à vista @returns {Map<number, 'apagado' | 'titulo'>} */
export function luzesEm(ms, ordem) {
    const passo = Math.min(ENTRE_PAINEIS_MS, (CORRENTE_MS - TITULO_MS) / Math.max(1, ordem.length - 1)), luzes = new Map();
    ordem.forEach((n, i) => { const desde = ms - ACENDE_MS - i * passo; if (desde < 0) luzes.set(n, 'apagado'); else if (desde < TITULO_MS) luzes.set(n, 'titulo'); });
    return luzes;
}

const ETAPAS = ['abrir', 'marcar', 'gravar', 'confirmar', 'pronta'], ETAPA_MS = 700;
/** As teclas dos rodapés e dos controlos, pela ordem em que se acendem e se apagam. */
const TECLAS = ['0-9', '1-7', '↑↓', 'e', 'i', '/', 'c', 'r', 'd', '?', 'Ctrl+C'];

/** O que os ponteiros das vagas marcam: cada barra vai ao fim da escala e assenta na sua vez. O número ao lado é sempre o verdadeiro. */
function ponteirosDasVagas(estado, ms) {
    const barras = estado.alvos.filter(a => a.cadeira).flatMap(a => (a.cadeira.escolhas ?? []).flatMap(e => [[e.turma, e.vagas], ...(e.alternativas ?? []).map(t => [t, e.alternativasVagas?.[t]])].map(([turma, v]) => ({ chave: chaveDasVagas(a.nome, turma), vagas: Number.isFinite(v) ? v : 0 }))));
    const maximo = Math.max(1, ...barras.map(b => b.vagas)), cheio = comToque(ms) * maximo;
    return new Map(barras.map((b, j) => [b, assentaEm(ms) * 1.4 - 0.4 * j / barras.length]).filter(([, p]) => p < 1).map(([b, p]) => [b.chave, { de: Math.min(maximo, Math.max(0, cheio + (b.vagas - cheio) * mola(p))), parte: 0 }]));
}

/** A ligação: as respostas verdadeiras, com o gráfico a ir ao fim da escala antes de as mostrar. Sem nenhuma, o painel volta a dizê-lo quando as barras chegam ao zero. */
function ligacaoNoArranque(aoVivo, ms) {
    const l = aoVivo?.ligacao, assenta = assentaEm(ms), cheio = sobe(ms);
    if (assenta >= 1) return aoVivo;
    const ultimaMs = Math.round(Math.max(1, cheio * RESPOSTA_MA_MS) * (Math.max(1, l?.ultimaMs ?? 1) / RESPOSTA_MA_MS) ** suave(assenta));
    return { ...aoVivo, ativo: l ? aoVivo.ativo : true, ligacao: { pedidos: 0, recusados: 0, falhados: 0, ritmo: 'maximo', amostras: [], ...l, ultimaMs, chegada: { novas: 0, parte: 1, ...l?.chegada, ponteiro: { cheio, assenta } } } };
}

/** A sequência com todas as etapas acesas, e a apagarem-se cadeira a cadeira; `null` quando já não há nenhuma acesa. */
function temposNoArranque(estado, ms) {
    const alvos = estado.alvos.filter(a => a.cadeira), inicio = Date.parse(estado.painel?.agendador?.horaH ?? '') || 0, quando = k => inicio + (k + 1) * ETAPA_MS, dura = (alvos.length + ETAPAS.length - 1) * ETAPA_MS;
    const acesas = alvos.map((a, i) => ETAPAS.filter((_, j) => ms < apagaEm(i * ETAPAS.length + ETAPAS.length - 1 - j, alvos.length * ETAPAS.length)));
    if (!acesas.flat().length) return null;
    return { tempos: new Map(alvos.map((a, i) => [a.nome, Object.fromEntries(acesas[i].map((e, j) => [e, new Date(quando(i + j)).toISOString()]))])), dura,
        barras: ms < CHEGA_MS ? new Map(alvos.map((a, i) => [a.nome, { de: quando(i) + sobe(ms) * (ETAPAS.length - 1) * ETAPA_MS, parte: 0 }])) : new Map() };
}

/** O que os painéis mostram no instante `ms` da sequência: o ecrã verdadeiro, com as luzes acesas e os ponteiros a mexer-se por cima. O estado recebido não muda. @param {any} estado @param {number} ms */
export function estadoNoArranque(estado, ms) {
    const n = estado.alvos.length, acesa = i => ms < apagaEm(i, n), valor = contagemDaHoraH(estado).valor, sequencia = estado.tempos || !n ? null : temposNoArranque(estado, ms);
    const siglas = estado.alvos.map((a, i) => ({ sigla: a.cadeira?.sigla, feita: ['assegurado', 'simulado'].includes(a.estado), parte: entre((apagaEm(i, n) - ms) / ESVAZIA_MS) })).filter(x => x.sigla && !x.feita && x.parte > 0);
    const partes = new Map(siglas.map(x => [x.sigla, x.parte])), animacao = estado.animacao ?? animacaoEm([], estado, ms);
    const algarismos = (texto, tamanho) => {
        const quantos = texto.replace(/\D/g, '').length;
        return algarismosARolar(texto, tamanho, (d, i) => { const p = entre((ms - VOLTA_MS - i * (NO_LUGAR_MS - VOLTA_MS - RODA_MS) / quantos) / RODA_MS); return p >= 1 ? d : 8 + ((d - 8 + 10) % 10 + 10) * (1 - (1 - p) ** 2.2); });
    };
    return {
        ...estado, selo: { tom: 'dados', texto: 'AQUECIMENTO' }, titulo: 'A ligar os painéis', ...(/\d/.test(valor) || ms >= NO_LUGAR_MS ? {} : { contador: 'T-88:88:88' }),
        alvos: estado.alvos.map((a, i) => (acesa(i) ? { ...a, simbolo: '●', passo: 4 } : a)), prontidao: estado.prontidao.map((p, i, l) => (ms < apagaEm(i, l.length) ? { ...p, luz: ms < VERMELHO_MS ? 'aviso' : 'vermelho' } : p)),
        ...(partes.size ? { cheias: new Set(partes.keys()) } : {}), ...(sequencia ? { tempos: sequencia.tempos } : {}), painel: { ...estado.painel, aoVivo: ligacaoNoArranque(estado.painel?.aoVivo, ms) },
        animacao: { ...animacao, algarismos, vagas: ponteirosDasVagas(estado, ms), tecla: ms < NO_LUGAR_MS ? new Set(TECLAS.filter((_, i) => ms >= ACENDE_MS + i / TECLAS.length * CORRENTE_MS && ms < apagaEm(i, TECLAS.length))) : null,
            ...(sequencia ? { sequencia: sequencia.barras, duracaoDaSequencia: sequencia.dura } : {}), ...(assentaEm(ms) < 1 ? { ponteiro: { cheio: comToque(ms), assenta: mola(assentaEm(ms)) } } : {}),
            ...(partes.size ? { enche: aula => partes.get(aula.rotulo.split(' ')[0]) ?? null } : {}) }
    };
}

/** Os interruptores: ligados todos, e depois cada um volta ao seu. @param {any[]} controlos @param {number} ms */
export const controlosNoArranque = (controlos, ms) => controlos.map((c, i) => (c.ligado === undefined || ms >= apagaEm(i, controlos.length) ? c : { ...c, ligado: true }));
