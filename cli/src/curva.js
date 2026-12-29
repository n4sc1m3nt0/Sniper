// R572 (D506): a curva da ligação. Cada célula tem 2×4 pontos (braille), por isso a linha sobe e desce quatro vezes mais fino do que uma linha de texto, sem os degraus
// das barras nem falhas entre linhas. Entre as respostas medidas a curva é contínua; cada ponto pesa também os vizinhos, para um valor solto não fazer um dente.
// Os números do painel são sempre os medidos: só o desenho é suavizado.
import { useEffect, useRef, useState } from 'react';
import { useFotograma } from './movimento.js';

const PONTOS_POR_AMOSTRA = 4;
/** Os bits de cada coluna de pontos, de baixo para cima. */
const BITS = [[0x40, 0x04, 0x02, 0x01], [0x80, 0x20, 0x10, 0x08]];

const alisar = v => v.map((x, i) => (v[Math.max(0, i - 1)] + 2 * x + v[Math.min(v.length - 1, i + 1)]) / 4);
/** O valor entre duas amostras, por uma curva que passa pelas quatro à volta (Catmull-Rom). */
function entre(v, onde) {
    const i = Math.min(v.length - 1, Math.max(0, Math.floor(onde))), f = Math.min(1, Math.max(0, onde - i)), de = k => v[Math.min(v.length - 1, Math.max(0, k))];
    const [a, b, c, d] = [de(i - 1), de(i), de(i + 1), de(i + 2)];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/** Os limites da escala: os das amostras à vista, com um mínimo de amplitude para uma ligação estável se ver estável. @param {number[]} v */
export function escalaDe(v) {
    const minimo = Math.min(...v), maximo = Math.max(...v), folga = Math.max(0, Math.max(10, maximo * 0.25) - (maximo - minimo));
    const de = Math.max(0, minimo - folga / 2);
    return { minimo: de, maximo: Math.max(maximo, de + (maximo - minimo) + folga) };
}

/**
 * A curva em `linhas` linhas de `colunas` células, com as respostas mais recentes à direita: cada linha é uma lista de `[texto, 'linha' | 'area' | 'vazio']`.
 * `novas` e `parte`: enquanto as últimas `novas` amostras entram, `parte` vai de 0 a 1 e a curva desliza até elas.
 * @param {number[]} valores @param {number} colunas @param {number} linhas @param {{ novas?: number, parte?: number }} [chegada]
 * @returns {{ linhas: [string, 'linha' | 'area' | 'vazio'][][], minimo: number | null, maximo: number | null }}
 */
export function curva(valores, colunas, linhas, { novas = 0, parte = 1 } = {}) {
    const largura = colunas * 2, altura = linhas * 4, n = valores.length;
    if (!n || colunas < 1) return { linhas: Array.from({ length: linhas }, () => [[' '.repeat(Math.max(0, colunas)), 'vazio']]), minimo: null, maximo: null };
    const v = alisar(valores), aVista = Math.min(n, Math.ceil(largura / PONTOS_POR_AMOSTRA) + 1), passo = (largura - 1) / Math.max(1, aVista - 1);
    const chegam = Math.min(novas, Math.max(0, n - 1)), fim = n - 1 - chegam * (1 - parte);
    const antes = escalaDe(v.slice(Math.max(0, n - chegam - aVista), n - chegam)), agora = escalaDe(v.slice(-aVista));
    const minimo = antes.minimo + (agora.minimo - antes.minimo) * parte, maximo = antes.maximo + (agora.maximo - antes.maximo) * parte, chao = Math.max(1, Math.round(altura * 0.15));
    const niveis = Array.from({ length: largura }, (_, x) => {
        const u = (entre(v, fim - (largura - 1 - x) / passo) - minimo) / (maximo - minimo);
        return chao + Math.round(Math.min(1, Math.max(0, u)) * (altura - chao));
    });
    return {
        minimo, maximo,
        linhas: Array.from({ length: linhas }, (_, i) => {
            const base = (linhas - 1 - i) * 4, bocados = [];
            for (let c = 0; c < colunas; c++) {
                const cheios = [0, 1].map(k => Math.min(4, Math.max(0, niveis[c * 2 + k] - base)));
                const bits = cheios.reduce((b, quantos, k) => b | BITS[k].slice(0, quantos).reduce((x, y) => x | y, 0), 0);
                const daLinha = [0, 1].some(k => niveis[c * 2 + k] > base && niveis[c * 2 + k] <= base + 4), tipo = !bits ? 'vazio' : daLinha ? 'linha' : 'area';
                const letra = bits ? String.fromCodePoint(0x2800 + bits) : ' ';
                if (bocados.at(-1)?.[1] === tipo) bocados.at(-1)[0] += letra; else bocados.push([letra, tipo]);
            }
            return bocados;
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
