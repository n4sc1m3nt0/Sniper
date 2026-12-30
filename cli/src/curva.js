// R572 (D506), R573 (D507), R592 (D527): o gráfico da ligação. Cada resposta é uma barra, com uma célula de largura e outra de intervalo, e sobe em linhas inteiras: a barra é toda pintada da
// mesma maneira, sem letras, e por isso fica direita e sem riscos em qualquer terminal. A escala começa sempre no zero: uma ligação estável vê-se estável, e um pico vê-se do tamanho que
// teve. R574 (D508): ao lado fica a escala em ms, e cada barra tem a cor do tempo que mostra.
import { useRef } from 'react';
import { ASPETO as T } from './aspeto.js';
import { useTempo } from './movimento.js';

/** Uma barra e o intervalo que a separa da anterior. */
const PASSO_DAS_BARRAS = 2;

/** O topo da escala: um número redondo por cima da resposta mais lenta à vista, para não mudar a cada pedido. @param {number[]} v */
export function topoDaEscala(v) {
    const alvo = Math.max(100, Math.max(...v) * 1.05), potencia = 10 ** Math.floor(Math.log10(alvo));
    return [1, 1.5, 2, 3, 4, 5, 7.5, 10].map(k => k * potencia).filter(x => x >= alvo)[0];
}

/** As respostas que contam para a escala, mesmo quando se veem menos: num painel estreito ela não muda mais vezes do que num largo. */
const NA_MEMORIA = 40;
/**
 * O topo da escala com memória: sobe logo que uma resposta não cabe, e só desce quando as que estão à vista cabem na escala de baixo com folga. Sem isto, respostas perto de um limite
 * faziam a escala, e o gráfico todo, ir e voltar. @param {number[]} v as respostas, da mais antiga à mais recente @param {number} barras quantas estão à vista
 */
export function topoEstavel(v, barras) {
    const contam = Math.max(NA_MEMORIA, barras);
    let topo = 0;
    for (let k = 0; k < v.length; k++) {
        const aVista = v.slice(Math.max(0, k - contam + 1), k + 1), folgado = topoDaEscala(aVista.map(x => x * 1.25));
        if (topoDaEscala(aVista) > topo) topo = topoDaEscala(aVista); else if (folgado < topo) topo = folgado;
    }
    return topo;
}

/** Até aqui uma resposta é boa (verde); a partir daqui é má (vermelho). Os limites são fixos, para a mesma cor dizer sempre o mesmo, seja qual for o topo da escala. */
export const RESPOSTA_BOA_MS = 100, RESPOSTA_MA_MS = 2000;
const TONS = 16, CANAIS = [T.sucesso, T.aviso, T.vermelho].map(cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)));

/** A cor de um tempo de resposta: do verde ao vermelho, com o amarelo dos avisos a meio. Conta em proporção (o dobro do tempo é sempre o mesmo passo na cor). @param {number} ms */
export function corDaResposta(ms) {
    const onde = Math.log(Math.max(1, ms) / RESPOSTA_BOA_MS) / Math.log(RESPOSTA_MA_MS / RESPOSTA_BOA_MS), tom = Math.round(Math.min(1, Math.max(0, onde)) * TONS) / TONS * 2, i = Math.min(1, Math.floor(tom));
    return `#${CANAIS[i].map((v, k) => Math.round(v + (CANAIS[i + 1][k] - v) * (tom - i)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/**
 * Os valores da escala, um por linha do gráfico (`null` nas linhas sem valor): o topo, o zero e, com altura, divisões iguais e redondas entre os dois. Cada valor fica na linha
 * onde o gráfico chega quando a resposta demora esse tempo.
 * @param {number} topo @param {number} linhas @returns {(number | null)[]}
 */
export function escalaDoGrafico(topo, linhas) {
    const redondo = v => [1, 2, 2.5, 5].includes(v / 10 ** Math.floor(Math.log10(v))), partes = [5, 4, 3].find(d => linhas >= 2 * d + 1 && redondo(topo / d)) ?? (linhas >= 5 ? 2 : 1), marcas = Array(linhas).fill(null);
    for (let k = partes; k >= 0; k--) marcas[Math.min(linhas - 1, Math.floor(k * linhas / partes))] = topo - k * topo / partes;
    return marcas;
}

/** Quantas respostas ainda estão por aparecer, das que acabaram de chegar: entram uma a uma, inteiras. */
export const porAparecer = (n, { novas = 0, parte = 1 } = {}) => Math.round(Math.min(novas, Math.max(0, n - 1)) * (1 - parte));
const suave = x => { const p = Math.min(1, Math.max(0, x)); return p * p * (3 - 2 * p); };

/**
 * O gráfico em `linhas` linhas de `colunas` células, com a resposta mais recente à direita e o zero em baixo. R592 (D528): é rígido. As barras estão sempre nas mesmas colunas, cada uma é uma
 * resposta inteira, com a altura e a cor dela, e quando chega outra passam todas um lugar para a esquerda. Os lugares ainda sem resposta ficam apagados, com uma linha.
 * @param {number[]} valores @param {number} colunas @param {number} linhas
 * @param {{ novas?: number, parte?: number, topo?: number, ponteiro?: { cheio: number, assenta: number } }} [chegada] `topo`: a escala, quando não sai das respostas; `ponteiro`: na sequência
 * de arranque, as barras sobem juntas até `cheio` (0 a 1) da escala e, com `assenta` de 0 a 1, descem cada uma para a sua resposta, sem nunca voltarem a subir
 * @returns {{ linhas: string[], tempos: (number | null)[], maximo: number | null }} `linhas`: `█` onde há barra; `tempos`: a resposta de cada coluna (o intervalo tem a da barra à direita dele; `null`: apagada); `maximo`: o topo da escala
 */
export function curva(valores, colunas, linhas, { topo = undefined, ponteiro = undefined, ...chegada } = {}) {
    const barras = Math.max(0, Math.ceil(colunas / PASSO_DAS_BARRAS)), vistas = valores.slice(0, valores.length - porAparecer(valores.length, chegada)), n = vistas.length;
    const verdadeiro = topo ?? (n ? topoEstavel(vistas, barras) : null), reais = Array.from({ length: barras }, (_, b) => vistas[n - 1 - b] ?? null); // da direita para a esquerda
    let maximo = verdadeiro, daBarra = reais.map(v => ({ v, parte: v === null ? 0 : v / (verdadeiro ?? 1) }));
    if (ponteiro) {
        const { cheio, assenta } = ponteiro, fim = verdadeiro ?? 100, escala = assenta >= 1 ? fim : Math.max(fim, topoDaEscala([RESPOSTA_MA_MS * (fim / RESPOSTA_MA_MS) ** assenta / 1.06]));
        maximo = escala;
        daBarra = daBarra.map((x, b) => { const p = suave(assenta * 1.35 - 0.35 * b / barras); if (p >= 1) return x; const parte = cheio + (x.parte - cheio) * p; return { parte, v: Math.max(1, parte * escala) }; });
    }
    const altura = daBarra.map(({ parte }) => Math.min(linhas, Math.max(1, Math.round(parte * linhas)))), daDireita = c => colunas - 1 - c;
    return {
        maximo,
        tempos: Array.from({ length: Math.max(0, colunas) }, (_, c) => daBarra[Math.floor(daDireita(c) / PASSO_DAS_BARRAS)].v),
        linhas: Array.from({ length: linhas }, (_, i) => Array.from({ length: Math.max(0, colunas) }, (__, c) => (daDireita(c) % PASSO_DAS_BARRAS === 0 && altura[daDireita(c) / PASSO_DAS_BARRAS] >= linhas - i ? '█' : ' ')).join(''))
    };
}

/** R578 (D512): ao fim deste tempo falta cerca de um terço do caminho; ao fim de três, a resposta está no lugar. */
const DESLIZA_MS = 50, MAIS_ATRASO = 8;
/**
 * O movimento: quando chegam várias respostas juntas, entram uma a uma em cerca de 0,15 segundos. Se chegarem outras a meio, continua a partir de onde vai; parado, não gasta nada.
 * Com `ativo` falso (sem corrida, ou com o movimento reduzido) mostra logo o que há.
 * @param {{ em: string }[]} amostras @param {boolean} ativo
 */
export function useChegada(amostras, ativo) {
    const ultima = amostras.at(-1)?.em ?? '', visto = useRef({ em: ultima, atraso: 0, ms: 0 }), v = visto.current;
    if (!ativo) Object.assign(v, { em: ultima, atraso: 0 });
    else if (v.em !== ultima) { v.atraso = Math.min(MAIS_ATRASO, v.atraso + amostras.length - 1 - amostras.findLastIndex(a => a.em <= v.em)); v.em = ultima; }
    const ms = useTempo({ ativo: v.atraso > 0 });
    if (ms > v.ms) v.atraso *= Math.exp((v.ms - ms) / DESLIZA_MS);
    v.ms = ms;
    if (v.atraso < 0.5) v.atraso = 0; // a última já está à vista
    const novas = Math.ceil(v.atraso);
    return novas ? { novas, parte: 1 - v.atraso / novas } : { novas: 0, parte: 1 };
}
