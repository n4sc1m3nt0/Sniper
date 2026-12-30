// R592 (D527): o screensaver. O ecrã é o do sniper (`EcraEstado`), com as cores de sempre e dados de exemplo; aqui diz-se como cada peça se mexe, como num painel de mostradores: os
// algarismos rolam, o gráfico faz ondas, as barras e os blocos sobem e descem, as luzes acendem e apagam. Cada painel tem várias formas, uma de cada vez, e apaga-se um instante quando
// passa à seguinte. Puro: o ecrã inteiro sai do instante `ms`.
import { PARADA } from './animacoes.js';
import { DIA, GUIAO } from './ciclo-da-demonstracao.js';
import { chaveDasVagas } from './dados-dos-paineis.js';
import { estadoDaCli } from './demonstracao.js';
import { PONTOS as RODA } from './movimento.js';
import { DESENHO, algarismosARolar } from './paineis.js';

const VOLTA = 2 * Math.PI, entre = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), resto = (n, m) => ((n % m) + m) % m;
/** De 0 a 1 e de volta a 0, em cada volta de `x`. */
const onda = x => 0.5 - 0.5 * Math.cos(VOLTA * x);
/** De 0 a 1, devagar nas pontas. */
const suave = x => { const p = entre(x); return p * p * (3 - 2 * p); };
/** Vai e volta em linha reta, com uma paragem em cada ponta. */
const vaivem = x => { const p = resto(x, 1) * 2; return suave((p < 1 ? p : 2 - p) * 1.25 - 0.125); };

// ───── o ritmo ─────
/** Quanto dura cada forma, por painel (o da tecla). Não são múltiplos uns dos outros, para os painéis não mudarem todos ao mesmo tempo. */
export const DURA_MS = Object.freeze({ 1: 7000, 2: 6100, 3: 8300, 4: 7700, 5: 6700, 6: 11_300, 7: 9100, 8: 13_700, 9: 7300, 10: 8900 });
/** O painel apagado, e só com o título, entre duas formas. */
const APAGADO_MS = 260, TITULO_MS = 160;
/** Quanto demora o movimento a nascer e a acabar. */
const NASCE_MS = 700, ACABA_MS = 600, PARADA_MS = 260;
/** De tempos a tempos apagam-se todos, em fila, e voltam a acender-se. */
export const GERAL_MS = 45_000;
const FILA = [1, 2, 3, 4, 9, 5, 6, 7, 10, 8], NA_FILA_MS = 110, ESCURO_MS = 450, FILA_MS = FILA.length * NA_FILA_MS;

/** A forma de um painel neste instante: qual, há quantos segundos, e a força do movimento, que nasce e acaba em zero. */
export function atoDo(n, ms) {
    const dura = DURA_MS[n], desvio = n * 617, t = ms + desvio, k = Math.floor(t / dura), dentro = t - k * dura;
    return { k, s: dentro / 1000, parte: dentro / dura, forca: suave((dentro - APAGADO_MS - TITULO_MS) / NASCE_MS) * suave((dura - dentro) / ACABA_MS) };
}
const formaDe = (formas, k) => formas[Object.keys(formas)[k % Object.keys(formas).length]];

/** Os painéis apagados, ou só com o título, neste instante. @param {number} ms @returns {Map<number, 'apagado' | 'titulo'>} */
export function luzesDosPaineis(ms) {
    const luzes = new Map(), geral = ms >= GERAL_MS ? ms % GERAL_MS : Infinity;
    FILA.forEach((n, i) => {
        const daFila = geral - i * NA_FILA_MS, { s } = atoDo(n, ms), dentro = s * 1000;
        if (daFila >= 0 && daFila < FILA_MS + ESCURO_MS) luzes.set(n, 'apagado');
        else if (daFila >= 0 && daFila < FILA_MS + ESCURO_MS + TITULO_MS) luzes.set(n, 'titulo');
        else if (ms > DURA_MS[n] && dentro < APAGADO_MS) luzes.set(n, 'apagado');
        else if (ms > DURA_MS[n] && dentro < APAGADO_MS + TITULO_MS) luzes.set(n, 'titulo');
    });
    return luzes;
}

// ───── os algarismos ─────
/** A volta do contorno de um algarismo, ponto a ponto `[linha, coluna]`. */
const CONTORNO = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [4, 1], [4, 0], [3, 0], [2, 0], [1, 0]];
const NA_VOLTA = new Map(CONTORNO.map(([r, c], i) => [`${r},${c}`, i]));
/**
 * As formas de os algarismos correrem. `roda`: onde vai a roda de cada algarismo (`i` de `n`, da esquerda para a direita), como num conta-quilómetros: a parte inteira é o algarismo à
 * vista e a outra é quanto já rolou para o seguinte. `ponto`: quais dos pontos do 8 estão acesos. @type {Record<string, { roda?: (i: number, n: number, s: number) => number, ponto?: (r: number, c: number, i: number, n: number, s: number) => boolean }>}
 */
export const FORMAS_DOS_ALGARISMOS = {
    contaQuilometros: { roda: (i, n, s) => { const total = 9870 + s * s * 9, casa = 10 ** (n - 1 - i), v = total / casa; return i === n - 1 ? v : Math.floor(v) + Math.max(0, (resto(total, casa) - casa + 1)); } },
    onda: { roda: (i, n, s) => 4.5 + 4.5 * Math.sin(VOLTA * (s / 3.4 - i / n)) },
    volta: { ponto: (r, c, i, n, s) => { const k = NA_VOLTA.get(`${r},${c}`); return k !== undefined && resto((i % 2 ? -k : k) - Math.floor(s * 12), 12) >= 7; } },
    roleta: { roda: (i, n, s) => { const volta = Math.floor(s / 3.5), p = entre((s - volta * 3.5) / (1.1 + i * 0.32)), alvo = resto(i * 7 + volta * 3 + 4, 10); return alvo - 24 * (1 - p) ** 3; } },
    nivel: { ponto: (r, c, i, n, s) => 5 - r <= Math.round(5 * onda(s / 1.7 - i / n)) },
    juntos: { roda: (i, n, s) => { const x = s * 2.6, k = Math.floor(x); return k + suave((x - k) * 2.2); } },
    cortina: { ponto: (r, c, i, n, s) => { const x = (i * 3 + c) / (n * 3), q = resto(s / 2.6, 1) * 2; return q < 1 ? x < q * 1.15 : x > (q - 1) * 1.15 - 0.08; } }
};
const doOito = (r, c) => DESENHO[8][r * 3 + c] === '1';
/** Os algarismos da contagem neste instante, no tamanho que o painel escolheu: as mesmas linhas e colunas que `algarismos()`. */
export function algarismosEm(ms) {
    const { k, s } = atoDo(1, ms), forma = formaDe(FORMAS_DOS_ALGARISMOS, k);
    return (texto, [colunas, linhas]) => {
        const quantos = [...texto].filter(c => c !== ':').length;
        if (forma.roda) return algarismosARolar(texto, [colunas, linhas], (d, i) => forma.roda?.(i, quantos, s) ?? d);
        const n = quantos, separa = ' '.repeat(Math.floor((colunas + 1) / 2));
        return Array.from({ length: 5 * linhas }, (_, y) => {
            let i = -1;
            return [...texto].map(ch => {
                if (ch === ':') return (Math.floor(y / linhas) % 2 ? '█' : ' ').repeat(colunas);
                i++;
                const aceso = c => {
                    const r = Math.floor(y / linhas);
                    return doOito(r, c) && Boolean(forma.ponto?.(r, c, i, n, s));
                };
                return [0, 1, 2].map(c => (aceso(c) ? '█' : ' ').repeat(colunas)).join('');
            }).join(separa);
        });
    };
}

// ───── o gráfico ─────
/** Quantas barras uma onda já andou: sempre barras inteiras, para a forma passar rígida, sem os picos tremerem entre duas colunas (R592, D528). */
const andou = (s, porSegundo) => Math.floor(s * porSegundo);
/** O cimo achatado: a barra mais alta fica lá o tempo de se ver. */
const patamar = (v, ate) => Math.min(ate, v), demora = v => entre(1.2 * v, -1, 1);
/** As ondas do gráfico: a altura (0 a 1) no ponto `x`, contado em pedidos a partir da direita, ao fim de `s` segundos. */
export const FORMAS_DO_GRAFICO = {
    seno: (x, s) => 0.5 + 0.46 * Math.sin(VOLTA * (x + andou(s, 7)) / 18),
    batimento: (x, s) => { const p = resto(x + andou(s, 6), 26); return 0.1 + patamar(0.88 * Math.exp(-(((p - 8) / 2.8) ** 2)), 0.78) + patamar(0.4 * Math.exp(-(((p - 18) / 3) ** 2)), 0.34); },
    corda: (x, s) => 0.5 + 0.46 * Math.sin(VOLTA * x / 13) * demora(Math.cos(VOLTA * s / 2.8)),
    serra: (x, s) => 0.06 + 0.9 * entre(1.45 * (1 - resto(x + andou(s, 6), 18) / 18) - 0.2),
    duas: (x, s) => { const p = VOLTA * (x - andou(s, 6)) / 28; return 0.5 + 0.3 * Math.sin(p) + 0.18 * Math.sin(2 * p + 1); },
    salto: (x, s) => { const onde = Math.round(16 - 14 * Math.cos(VOLTA * s / 7)); return 0.08 + patamar(1.15 * Math.exp(-(((x - onde) / 5.5) ** 2)), 0.88); },
    degraus: (x, s) => 0.1 + 0.86 * suave(1.4 * Math.sin(VOLTA * (x + andou(s, 6)) / 18) + 0.5),
    maré: (x, s) => 0.08 + 0.88 * onda(s / 4) * (0.7 + 0.3 * Math.sin(VOLTA * x / 16))
};
const PEDIDOS = 90, TOPO_MS = 2000, BASE_MS = 60;
function ligacaoEm(ms, l) {
    const { k, s: agora, forca } = atoDo(3, ms), f = formaDe(FORMAS_DO_GRAFICO, k), s = entre(agora, (APAGADO_MS + TITULO_MS + NASCE_MS + PARADA_MS) / 1000, (DURA_MS[3] - ACABA_MS - PARADA_MS) / 1000) /* a onda só anda depois de as barras subirem, e pára antes de descerem */, em = x => Math.round(BASE_MS + (TOPO_MS - BASE_MS) * entre(0.04 + (f(x, s) - 0.04) * forca));
    return { ...l, amostras: Array.from({ length: PEDIDOS }, (_, i) => ({ em: '', estado: 200, ms: em(PEDIDOS - 1 - i) })), ultimaMs: em(0), chegada: { novas: 0, parte: 1, topo: TOPO_MS } };
}

// ───── as barras das vagas ─────
/** As ondas das barras: quanto está cheia (0 a 1) a barra `j` de `n`, ao fim de `s` segundos. */
export const FORMAS_DAS_BARRAS = {
    onda: (j, n, s) => onda(s / 2.4 - j / n),
    alternadas: (j, n, s) => (j % 2 ? 1 - vaivem(s / 2.6) : vaivem(s / 2.6)),
    doMeio: (j, n, s) => onda(s / 2 - Math.abs(j - (n - 1) / 2) / n * 1.3),
    escada: (j, n, s) => { const q = resto(s / 4.2, 1) * 2, p = q < 1 ? q * 1.3 : (q - 1) * 1.3, cheia = suave((p - j / n) / 0.3); return q < 1 ? cheia : 1 - cheia; },
    espectro: (j, n, s) => entre(0.5 + 0.28 * Math.sin(s * 5.1 + j * 2.4) + 0.27 * Math.sin(s * 3.3 - j * 4.1)),
    juntas: (j, n, s) => vaivem(s / 2.2)
};
// ───── os blocos da semana ─────
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex'], HORAS = [['09:00', '11:00'], ['11:00', '13:00'], ['14:00', '16:00'], ['16:00', '18:00']];
const ESPIRAL = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2], [2, 2], [1, 2]], NA_ESPIRAL = new Map(ESPIRAL.map(([d, h], i) => [`${d},${h}`, i / ESPIRAL.length]));
/** Enche e esvazia pela ordem `quando` (0 a 1), em voltas de `dura` segundos. */
const pelaOrdem = (quando, s, dura) => { const q = resto(s / dura, 1) * 2, p = suave(((q < 1 ? q : q - 1) * 1.35 - quando) / 0.3); return q < 1 ? p : 1 - p; };
/** Quanto está cheio (0 a 1) o bloco do dia `d` (0 a 4) e do lugar `h` (0 a 3). */
export const FORMAS_DOS_BLOCOS = {
    diagonal: (d, h, s) => onda(s / 2.6 - (d + h) / 8),
    colunas: (d, h, s) => entre(4 * onda(s / 2.2 - d / 5) * 1.1 - h),
    espiral: (d, h, s) => pelaOrdem(NA_ESPIRAL.get(`${d},${h}`) ?? 0, s, 4),
    xadrez: (d, h, s) => ((d + h) % 2 ? 1 - vaivem(s / 2.4) : vaivem(s / 2.4)),
    doMeio: (d, h, s) => onda(s / 2.4 - Math.hypot(d - 2, (h - 1.5) * 1.2) / 4),
    linhas: (d, h, s) => pelaOrdem((h * 5 + (h % 2 ? 4 - d : d)) / 20, s, 3.6)
};
// ───── as luzes em fila: as verificações, as cadeiras e as teclas ─────
/** Se a luz `i` de `n` está acesa. */
export const FORMAS_DAS_LUZES = {
    descer: (i, n, s) => pelaOrdem(i / n, s, 2.8) > 0.5,
    corrida: (i, n, s) => resto(i - Math.floor(s * 7), n) >= n - 2,
    alternadas: (i, n, s) => (i + Math.floor(s * 2.5)) % 2 === 0,
    vaivem: (i, n, s) => Math.abs(i - (n - 1) * vaivem(s / 2.2)) < 1,
    fechar: (i, n, s) => Math.abs(i - (n - 1) / 2) / (n / 2) >= 1 - 1.1 * onda(s / 2)
};
/** Quantas etapas (0 a 4) já deu a cadeira `i` de `n`. */
const etapasEm = (i, n, s, k) => Math.round(4 * [onda(s / 2.6 - i / n), pelaOrdem(i / n, s, 3.4), i % 2 ? 1 - vaivem(s / 2.4) : vaivem(s / 2.4), onda(s / 2.2 - Math.abs(i - (n - 1) / 2) / n)][k % 4]);

const TECLAS = ['e', 'i', 'c', 'r', 'd', '/', '?', 'd', 'r', 'c', 'i'], NOME_DAS_ETAPAS = ['a abrir', 'a marcar', 'a gravar', 'a confirmar'], CAMPOS = ['abrir', 'marcar', 'gravar', 'confirmar', 'pronta'];
/** A volta da luz pelas molduras dos painéis, no sentido dos ponteiros do relógio. */
const MOLDURAS = [1, 2, 3, 5, 10, 8, 7, 6, 4, 9], MOLDURA_MS = 420;
const TECLA_MS = 170, LINHA_MS = 380, ESCOLHA_MS = 1300, VAGAS_DE = 10, VAGAS_ATE = 99;

// ───── o dia de exemplo ─────
const BASE = estadoDaCli(DIA, GUIAO[0]), CHEIO = estadoDaCli(DIA, /** @type {any} */ (GUIAO.at(-1))), SIGLAS = BASE.alvos.map(a => a.cadeira.sigla), HORA_H_MS = Date.parse(BASE.painel.agendador.horaH);
const TURMAS = Object.fromEntries(BASE.alvos.map(a => [a.cadeira.sigla, a.cadeira.escolhas[0].turma])), AULAS = DIAS.flatMap((dia, d) => HORAS.map(([inicio, fim], k) => { const s = SIGLAS[(d + k) % SIGLAS.length]; return { dia, inicio, fim, fixa: false, rotulo: `${s} ${TURMAS[s]}` }; }));
/** O registo do screensaver: frases curtas, que cabem numa linha em qualquer janela. */
const FRASES = ['Relógio certo', 'Sessão iniciada', 'Rede disponível', 'Horários lidos', 'Página pronta', 'Avisos prontos', 'Vagas lidas', ...SIGLAS.map(s => `${s}: a gravar`), ...SIGLAS.map(s => `${s}: confirmada`), 'Tudo certo'];
const REGISTO = FRASES.map((texto, i) => ({ hora: `16:${String(44 + Math.floor(i / 9)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`, texto }));
const BARRAS = BASE.alvos.reduce((n, a) => n + a.cadeira.escolhas.reduce((x, e) => x + 1 + e.alternativas.length, 0), 0), DA_CORRIDA_MS = (SIGLAS.length + 4) * 400;

/** O que o ecrã mostra no instante `ms`. @param {number} ms */
export function estadoDoMostrador(ms) {
    const barras = atoDo(9, ms), daBarra = formaDe(FORMAS_DAS_BARRAS, barras.k), semana = atoDo(4, ms), doBloco = formaDe(FORMAS_DOS_BLOCOS, semana.k), prontas = atoDo(2, ms), daLuz = formaDe(FORMAS_DAS_LUZES, prontas.k), dosAlvos = atoDo(5, ms), daSequencia = atoDo(10, ms), roda = RODA[Math.floor(ms / 100) % RODA.length];
    const vagas = new Map(), sequencia = new Map(), tempos = new Map(), n = SIGLAS.length;
    let j = 0;
    const lerVagas = (nome, turma) => { const q = entre(daBarra(j++, BARRAS, barras.s)) * barras.forca; vagas.set(chaveDasVagas(nome, turma), { de: q * VAGAS_ATE, parte: 0 }); return VAGAS_DE + Math.round(q * (VAGAS_ATE - VAGAS_DE)); };
    const alvos = BASE.alvos.map((a, i) => {
        const passo = Math.round(etapasEm(i, n, dosAlvos.s, dosAlvos.k) * dosAlvos.forca), feita = passo === 4;
        return { ...a, simbolo: feita ? '✓' : '○', estado: feita ? 'assegurado' : 'em mira', detalhe: '', passo, etapa: passo && !feita ? NOME_DAS_ETAPAS[passo - 1] : null,
            cadeira: { ...a.cadeira, escolhas: a.cadeira.escolhas.map(e => ({ ...e, vagas: lerVagas(a.nome, e.turma), alternativasVagas: Object.fromEntries(e.alternativas.map(t => [t, lerVagas(a.nome, t)])) })) } };
    });
    alvos.forEach((a, i) => {
        const q = formaDe({ onda: () => onda(daSequencia.s / 3 - i / n), escada: () => pelaOrdem(i / n, daSequencia.s, 4.4), juntas: () => vaivem(daSequencia.s / 2.6), espelho: () => onda(daSequencia.s / 2.6 - Math.abs(i - (n - 1) / 2) / n) }, daSequencia.k)() * daSequencia.forca;
        tempos.set(a.nome, Object.fromEntries(CAMPOS.slice(0, Math.round(q * CAMPOS.length)).map((c, x) => [c, new Date(HORA_H_MS + (i + x) * 400 + 200).toISOString()])));
        sequencia.set(a.nome, { de: HORA_H_MS + i * 400 + 200 + q * 1600, parte: 0 });
    });
    const linha = Math.floor(ms / LINHA_MS), registo = Array.from({ length: 48 }, (_, i) => REGISTO[resto(linha + i, REGISTO.length)]);
    return {
        ...BASE, demonstracao: true, emCiclo: true, screensaver: true, janela: false, selo: { tom: 'dados', texto: 'EXEMPLO' }, titulo: 'Dados de exemplo', subtitulo: 'Qualquer tecla ou clique volta ao sniper.', explicacao: undefined,
        contador: 'T-88:88:88', contagem: `${alvos.filter(a => a.estado === 'assegurado').length}/${n}`, situacao: ['A aguardar a abertura', ''], alvos, selecionado: Math.round((n - 1) * vaivem(ms / (2 * n * ESCOLHA_MS))), cheias: new Set(SIGLAS), tempos, maximoDasVagas: VAGAS_ATE,
        prontidao: BASE.prontidao.map((p, i, l) => { const acesa = prontas.forca > 0.05 && daLuz(i, l.length, prontas.s); return { ...p, nome: p.nome.replace('Monitor e avisos', 'Avisos') /* o nome curto, que é o do painel com tudo certo */, ok: acesa ? true : null, aVerificar: false }; }), registo, consola: registo.map(r => `${r.hora}  ${r.texto}`), arranqueDeExemplo: resto(ms, 2600) < 1300,
        painel: { ...BASE.painel, agendador: CHEIO.painel.agendador, cadeiras: alvos.map(a => a.cadeira), semana: { ...BASE.painel.semana, aulas: AULAS }, aoVivo: { ...BASE.painel.aoVivo, ativo: true, ensaio: false, ligacao: ligacaoEm(ms, CHEIO.painel.aoVivo.ligacao) } },
        animacao: {
            ...PARADA, roda, vagas, sequencia, ponto: resto(ms, 700) < 350, algarismos: algarismosEm(ms), percurso: vaivem(ms / 5200), luzes: luzesDosPaineis(ms), moldura: MOLDURAS[Math.floor(ms / MOLDURA_MS) % MOLDURAS.length], tecla: TECLAS[Math.floor(ms / TECLA_MS) % TECLAS.length], duracaoDaSequencia: DA_CORRIDA_MS,
            enche: aula => entre(doBloco(DIAS.indexOf(aula.dia), HORAS.findIndex(([de]) => de === aula.inicio), semana.s)) * semana.forca
        }
    };
}
