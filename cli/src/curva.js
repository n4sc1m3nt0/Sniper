// R572 (D506), R573 (D507): o gráfico da ligação. Cada célula tem 2×4 pontos (braille), por isso a linha sobe e desce quatro vezes mais fino do que uma linha de texto. A linha
// passa por todas as respostas medidas, sem médias e sem curvas inventadas entre elas, e a escala começa sempre no zero: uma ligação estável vê-se estável, e um pico vê-se
// do tamanho que teve. R574 (D508): ao lado fica a escala em ms, e cada coluna tem a cor do tempo que mostra.
import { useRef } from 'react';
import { ASPETO as T } from './aspeto.js';
import { useTempo } from './movimento.js';

const PONTOS_POR_AMOSTRA = 4;
/** Os bits de cada coluna de pontos, de baixo para cima. */
const BITS = [[0x40, 0x04, 0x02, 0x01], [0x80, 0x20, 0x10, 0x08]];

/** O valor entre duas respostas: uma passagem suave que nunca sobe acima da maior nem desce abaixo da menor. */
function entre(v, onde) {
    const i = Math.min(v.length - 1, Math.max(0, Math.floor(onde))), f = Math.min(1, Math.max(0, onde - i)), seguinte = v[Math.min(v.length - 1, i + 1)];
    return v[i] + (seguinte - v[i]) * f * f * (3 - 2 * f);
}

/** O topo da escala: um número redondo por cima da resposta mais lenta à vista, para não mudar a cada pedido. @param {number[]} v */
export function topoDaEscala(v) {
    const alvo = Math.max(100, Math.max(...v) * 1.05), potencia = 10 ** Math.floor(Math.log10(alvo));
    return [1, 1.5, 2, 3, 4, 5, 7.5, 10].map(k => k * potencia).filter(x => x >= alvo)[0];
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

/**
 * O gráfico em `linhas` linhas de `colunas` células, com as respostas mais recentes à direita e o zero em baixo. `novas` e `parte`: enquanto as últimas `novas` amostras entram,
 * `parte` vai de 0 a 1 e o gráfico desliza até elas.
 * @param {number[]} valores @param {number} colunas @param {number} linhas @param {{ novas?: number, parte?: number }} [chegada]
 * @returns {{ linhas: string[], cheias: number[][], tempos: number[], maximo: number | null }} `cheias`: quanto de cada célula está por baixo da curva, em oitavos (R591); `tempos`: a resposta mais lenta de cada coluna; `maximo`: o topo da escala
 */
export function curva(valores, colunas, linhas, { novas = 0, parte = 1 } = {}) {
    const largura = colunas * 2, altura = linhas * 4, n = valores.length;
    if (!n || colunas < 1) return { linhas: Array(linhas).fill(' '.repeat(Math.max(0, colunas))), cheias: Array.from({ length: linhas }, () => Array(Math.max(0, colunas)).fill(0)), tempos: [], maximo: null };
    const chegam = Math.min(novas, Math.max(0, n - 1)), fim = n - 1 - chegam * (1 - parte), cabem = Math.ceil(largura / PONTOS_POR_AMOSTRA), passo = (largura - 1) / Math.max(1, Math.min(fim, cabem));
    // R578: a escala também passa de uma resposta para a seguinte sem saltos
    const topoEm = k => topoDaEscala(valores.slice(Math.max(0, k - cabem), k + 1)), ja = Math.floor(fim + 1e-9), falta = Math.max(0, fim - ja), agora = topoEm(n - 1), maximo = topoEm(ja) + (topoEm(Math.min(n - 1, ja + 1)) - topoEm(ja)) * falta;
    const pontos = Array.from({ length: largura }, (_, x) => entre(valores, fim - (largura - 1 - x) / passo)), alturas = pontos.map(v => Math.min(altura, Math.max(1, v / maximo * altura))), niveis = alturas.map(Math.round);
    return {
        cheias: Array.from({ length: linhas }, (_, i) => {
            const base = (linhas - 1 - i) * 4, daColuna = k => Math.min(4, Math.max(0, alturas[k] - base)) / 4;
            return Array.from({ length: colunas }, (__, c) => (Math.max(niveis[c * 2], niveis[c * 2 + 1]) > base ? Math.max(1, Math.round((daColuna(c * 2) + daColuna(c * 2 + 1)) * 4)) / 8 : 0));
        }),
        maximo: agora,
        tempos: Array.from({ length: colunas }, (_, c) => Math.max(pontos[c * 2], pontos[c * 2 + 1])),
        linhas: Array.from({ length: linhas }, (_, i) => {
            const base = (linhas - 1 - i) * 4;
            return Array.from({ length: colunas }, (__, c) => {
                const bits = [0, 1].reduce((b, k) => BITS[k].slice(0, Math.min(4, Math.max(0, niveis[c * 2 + k] - base))).reduce((x, y) => x | y, b), 0);
                return bits ? String.fromCodePoint(0x2800 + bits) : ' ';
            }).join('');
        })
    };
}

/** R578 (D512): ao fim deste tempo falta cerca de um terço do caminho; ao fim de três, a resposta está no lugar. */
const DESLIZA_MS = 50, MAIS_ATRASO = 8;
/**
 * O movimento: quando chegam respostas novas, a curva desliza até elas em cerca de 0,15 segundos. Se chegarem outras a meio, continua a partir de onde vai; parada, não gasta nada.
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
    if (v.atraso < 0.05) v.atraso = 0;
    const novas = Math.ceil(v.atraso);
    return novas ? { novas, parte: 1 - v.atraso / novas } : { novas: 0, parte: 1 };
}
