// R572 (D506), R573 (D507): o gráfico da ligação. Cada célula tem 2×4 pontos (braille), por isso a linha sobe e desce quatro vezes mais fino do que uma linha de texto. A linha
// passa por todas as respostas medidas, sem médias e sem curvas inventadas entre elas, e a escala começa sempre no zero: uma ligação estável vê-se estável, e um pico vê-se
// do tamanho que teve.
import { useEffect, useRef, useState } from 'react';
import { useFotograma } from './movimento.js';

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

/**
 * O gráfico em `linhas` linhas de `colunas` células, com as respostas mais recentes à direita e o zero em baixo. `novas` e `parte`: enquanto as últimas `novas` amostras entram,
 * `parte` vai de 0 a 1 e o gráfico desliza até elas.
 * @param {number[]} valores @param {number} colunas @param {number} linhas @param {{ novas?: number, parte?: number }} [chegada]
 * @returns {{ linhas: string[], maximo: number | null }}
 */
export function curva(valores, colunas, linhas, { novas = 0, parte = 1 } = {}) {
    const largura = colunas * 2, altura = linhas * 4, n = valores.length;
    if (!n || colunas < 1) return { linhas: Array(linhas).fill(' '.repeat(Math.max(0, colunas))), maximo: null };
    const aVista = Math.min(n, Math.ceil(largura / PONTOS_POR_AMOSTRA) + 1), passo = (largura - 1) / Math.max(1, aVista - 1);
    const chegam = Math.min(novas, Math.max(0, n - 1)), fim = n - 1 - chegam * (1 - parte);
    const antes = topoDaEscala(valores.slice(Math.max(0, n - chegam - aVista), n - chegam)), agora = topoDaEscala(valores.slice(-aVista)), maximo = antes + (agora - antes) * parte;
    const niveis = Array.from({ length: largura }, (_, x) => Math.min(altura, Math.max(1, Math.round(entre(valores, fim - (largura - 1 - x) / passo) / maximo * altura))));
    return {
        maximo,
        linhas: Array.from({ length: linhas }, (_, i) => {
            const base = (linhas - 1 - i) * 4;
            return Array.from({ length: colunas }, (__, c) => {
                const bits = [0, 1].reduce((b, k) => BITS[k].slice(0, Math.min(4, Math.max(0, niveis[c * 2 + k] - base))).reduce((x, y) => x | y, b), 0);
                return bits ? String.fromCodePoint(0x2800 + bits) : ' ';
            }).join('');
        })
    };
}

const PASSOS = 7;
/**
 * O movimento: quando chegam respostas novas, a curva leva uns sete décimos de segundo a deslizar até elas, a dez desenhos por segundo; parada, não gasta nada.
 * Com `ativo` falso (sem corrida, ou com o movimento reduzido) mostra logo o que há.
 * @param {{ em: string }[]} amostras @param {boolean} ativo
 */
export function useChegada(amostras, ativo) {
    const ultima = amostras.at(-1)?.em ?? '', [vista, definirVista] = useState(ultima), inicio = useRef(0);
    const chegou = ativo && vista !== ultima, n = useFotograma({ ativo: chegou, intervaloMs: 100 }), deslocou = Math.max(0, n - inicio.current);
    useEffect(() => { if (!chegou || deslocou >= PASSOS) { inicio.current = n; if (vista !== ultima) definirVista(ultima); } }, [chegou, deslocou, n, vista, ultima]);
    if (!chegou) return { novas: 0, parte: 1 };
    const conhecida = amostras.findLastIndex(a => a.em <= vista), parte = Math.min(1, deslocou / PASSOS);
    return { novas: Math.min(8, amostras.length - 1 - conhecida), parte: parte * (2 - parte) };
}
