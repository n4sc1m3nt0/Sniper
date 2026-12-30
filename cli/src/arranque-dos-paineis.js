// R586 (D521), R587 (D522): a sequência de arranque, como a de um painel de instrumentos. Ao abrir o sniper, os painéis ligam-se um a um, pela ordem do ecrã, com os algarismos já a
// correr; depois tudo percorre a escala (o gráfico, as barras, os blocos, as etapas, as verificações e as teclas) e no fim fica o ecrã verdadeiro. Enquanto dura, o cabeçalho diz
// «AQUECIMENTO»: o que se vê não é o estado da conta. Não atrasa nada: o sniper já está a ler por baixo, e qualquer tecla acaba a sequência. A demonstração e o site começam da mesma maneira. Puro.
import { animacaoEm } from './animacoes.js';

/** Quanto demoram os painéis a ligar-se, e quanto dura a sequência inteira. */
export const LIGAR_MS = 1200, ARRANQUE_MS = 3000;
/** O tempo às escuras no princípio, o que separa o título do conteúdo, e o máximo entre dois painéis. */
const ESCURO_MS = 160, CONTEUDO_MS = 140, ENTRE_PAINEIS_MS = 200;
/** Cada algarismo, e o tempo com tudo no máximo antes de aparecer o ecrã verdadeiro. */
const ALGARISMO_MS = 80, CHEIO_MS = 260;

/** Os painéis que ainda não estão ligados no instante `ms`: `apagado`, ou `titulo` com o título aceso e o conteúdo por aparecer. @param {number} ms @param {number[]} ordem os painéis à vista @returns {Map<number, 'apagado' | 'titulo'>} */
export function luzesEm(ms, ordem) {
    const entre = Math.min(ENTRE_PAINEIS_MS, (LIGAR_MS - ESCURO_MS - CONTEUDO_MS) / ordem.length), luzes = new Map();
    ordem.forEach((n, i) => { const desde = ms - ESCURO_MS - i * entre; if (desde < 0) luzes.set(n, 'apagado'); else if (desde < CONTEUDO_MS) luzes.set(n, 'titulo'); });
    return luzes;
}

const ETAPAS = ['a abrir', 'a marcar', 'a gravar', 'a confirmar'], TEMPOS = ['abrir', 'marcar', 'gravar', 'confirmar', 'pronta'];
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'e', 'i', 'c', 'r', 'd', '/', '?', '↑', 'Ctrl+C'];
/** A escala das vagas no teste: nunca chega às «poucas vagas», para o aviso delas não acender. */
const VAGAS_DE = 10, VAGAS_ATE = 99;
/** As respostas do teste: do verde ao vermelho, em progressão, a entrar pela direita. */
const RESPOSTAS = 24, A_VISTA = 120, respostaEm = k => Math.round(60 * 40 ** (Math.min(RESPOSTAS, Math.max(0, k)) / RESPOSTAS));

function ligacaoDoTeste(q) {
    const onde = q * RESPOSTAS, ultima = Math.floor(onde) + 1, amostras = Array.from({ length: A_VISTA }, (_, i) => ({ em: '', estado: 200, ms: respostaEm(ultima - A_VISTA + 1 + i) }));
    const ultimaMs = respostaEm(onde);
    return { pedidos: ultima, recusados: 0, falhados: 0, ritmo: 'maximo', ultimaMs, medianaMs: respostaEm(onde / 2), minimaMs: respostaEm(0), maximaMs: ultimaMs, amostras, chegada: { novas: 1, parte: onde - Math.floor(onde) } };
}

/** Onde vai a escala, de 0 a 1: parada enquanto os painéis se ligam, e no máximo um instante antes do fim. */
const escalaEm = ms => Math.min(1, Math.max(0, (ms - LIGAR_MS) / (ARRANQUE_MS - LIGAR_MS - CHEIO_MS)));
/** Quantos de `n` já estão feitos com a escala em `q`. */
const quantosDe = (q, n) => Math.min(n, Math.floor(q * n + 1e-9));

/**
 * O que os painéis mostram no instante `ms` da sequência: a forma do ecrã verdadeiro (os mesmos nomes, turmas e aulas), com tudo o que se mede a percorrer a escala. O estado recebido
 * não muda, e o que é só do teste (`emTeste`, `tempos`, `cheias`, `tudoNoMaximo`, `maximoDasVagas`) nunca chega ao sniper. @param {any} estado @param {number} ms
 */
export function estadoNoArranque(estado, ms) {
    const q = escalaEm(ms), quantos = n => quantosDe(q, n), d = Math.floor(ms / ALGARISMO_MS) % 10;
    const n = estado.alvos.length, passos = Math.floor(q * (n + 3) + 1e-9), etapas = Math.floor(q * (n + 4) + 1e-9), vaga = VAGAS_DE + Math.round(q * (VAGAS_ATE - VAGAS_DE)), naEscala = v => (Number.isFinite(v) ? vaga : v);
    const partes = new Map(estado.alvos.map((a, i) => [a.cadeira?.sigla ?? a.nome, Math.min(1, q * n - i)])), cheias = new Set([...partes].filter(([, p]) => p > 0).map(([s]) => s));
    const inicio = Date.parse(estado.painel?.agendador?.horaH ?? '') || 0, em = k => new Date(inicio + (k + 1) * 700).toISOString();
    const alvos = estado.alvos.map((a, i) => {
        const passo = Math.min(4, Math.max(0, passos - i)), { cadeira } = a;
        return { ...a, simbolo: '○', estado: 'em mira', detalhe: '', passo, etapa: passo ? ETAPAS[passo - 1] : null, ...(cadeira ? { cadeira: { ...cadeira, escolhas: (cadeira.escolhas ?? []).map(e => ({ ...e, vagas: naEscala(e.vagas), alternativasVagas: Object.fromEntries(Object.entries(e.alternativasVagas ?? {}).map(([t, v]) => [t, naEscala(v)])) })) } } : {}) };
    });
    const teste = {
        ...estado, emTeste: true, selo: { tom: 'dados', texto: 'AQUECIMENTO' }, titulo: 'A ligar os painéis', contador: `T-${d}:${d}${d}:${d}${d}`, contagem: `${quantos(n)}/${n}`, situacao: ['A aguardar a abertura', ''],
        pontos: estado.pontos.map((p, i, l) => ({ ...p, feito: i < quantos(l.length + 1) })), alvos, selecionado: n ? Math.min(n - 1, quantos(n)) : estado.selecionado, cheias, tudoNoMaximo: q === 1, maximoDasVagas: VAGAS_ATE,
        tempos: new Map(estado.alvos.map((a, i) => /** @type {[string, Record<string, string>]} */ ([a.nome, Object.fromEntries(TEMPOS.slice(0, Math.max(0, etapas - i)).map((e, j) => [e, em(i + j)]))])).filter(([, seus]) => Object.keys(seus).length)),
        prontidao: estado.prontidao.map((p, i, l) => ({ ...p, ok: i < quantos(l.length) ? true : null, aVerificar: i === quantos(l.length) })),
        registo: estado.registo.slice(0, quantos(estado.registo.length)), ...(estado.consola ? { consola: estado.consola.slice(0, quantos(estado.consola.length)) } : {}),
        painel: { ...estado.painel, aoVivo: { ...estado.painel?.aoVivo, ativo: true, ensaio: false, cadeiras: [], ligacao: ligacaoDoTeste(q) } }
    };
    return { ...teste, animacao: { ...animacaoEm([], teste, ms), tecla: TECLAS[Math.floor(ms / ARRANQUE_MS * TECLAS.length)] ?? null, enche: aula => partes.get(aula.rotulo.split(' ')[0]) ?? null } };
}

/** Os interruptores ligam-se à vez, como o resto. @param {any[]} controlos @param {number} ms */
export const controlosNoArranque = (controlos, ms) => controlos.map((c, i) => (c.ligado === undefined ? c : { ...c, ligado: i < quantosDe(escalaEm(ms), controlos.length) }));
