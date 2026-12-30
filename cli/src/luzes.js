// R591 (D525): as luzes do screensaver. Uma parede de luzes nas cores da CLI, na grelha dos painéis: um desenho atravessa o ecrã inteiro, desliza sem parar e dá lugar ao seguinte, que abre a partir do centro, e as molduras
// têm luzes a correr à volta. Sem texto, sem relógio e sem dados. Puro: a imagem inteira sai do instante `ms` e do tamanho da janela.
// As mudanças são contínuas: nenhuma luz pisca, por causa de quem é sensível a luz intermitente.
import { ASPETO as T, CORES_DAS_UCS, misturar } from './aspeto.js';
import { disporPaineis } from './paineis.js';

/** As cores da CLI, pela ordem em que passam umas às outras. */
export const CORES_DAS_LUZES = Object.freeze([T.marca, T.ia, T.aviso, T.sucesso, CORES_DAS_UCS[2], T.dados, CORES_DAS_UCS[1]]);
const TONS = 49, BRILHOS = 8, VOLTA = 2 * Math.PI;
/** Todas as cores que o screensaver pode mostrar, já misturadas: `[tom][brilho]`. */
const PALETA = Array.from({ length: TONS }, (_, i) => {
    const k = i / TONS * CORES_DAS_LUZES.length, de = Math.floor(k), cor = misturar(CORES_DAS_LUZES[(de + 1) % CORES_DAS_LUZES.length], k - de, CORES_DAS_LUZES[de]);
    return Array.from({ length: BRILHOS }, (__, b) => misturar(cor, 0.06 + 0.94 * (b / (BRILHOS - 1)) ** 1.5));
});
const resto = (n, m) => ((n % m) + m) % m;
/** @param {number} tom em voltas @param {number} brilho de 0 a 1 */
const corDaLuz = (tom, brilho) => PALETA[Math.floor(resto(tom, 1) * TONS) % TONS][Math.round(Math.max(0, Math.min(1, brilho)) * (BRILHOS - 1))];

/**
 * Os desenhos. Cada um diz, para um ponto do ecrã, a faixa de luz em que está e a cor dela, em voltas; o tempo faz as faixas andar. `x` e `y` contam-se do centro, em luzes; `r`: a distância; `a`:
 * o ângulo, em voltas; `m`: metade da altura do ecrã, para o desenho ter o mesmo aspeto em qualquer janela; `s`: os segundos. O ângulo só entra multiplicado por um número inteiro, senão via-se uma
 * costura onde ele dá a volta.
 * @type {Record<string, (p: { x: number, y: number, r: number, a: number, m: number, s: number }) => [number, number]>}
 */
export const DESENHOS = {
    aneis: ({ r, m, s }) => { const f = 3 * r / m - s * 0.45; return [f, f / 6]; },
    espiral: ({ r, a, m, s }) => { const f = 2.2 * r / m - s * 0.45; return [f + 3 * a, f / 6 + a]; },
    diamantes: ({ x, y, m, s }) => { const f = 2.4 * (Math.abs(x) + Math.abs(y)) / m - s * 0.45; return [f, f / 6]; },
    roda: ({ r, a, m, s }) => { const f = 0.35 * Math.sin(2.4 * r / m - s * 0.8) - s * 0.35; return [f + 7 * a, f / 7 + a]; },
    ondas: ({ x, y, m, s }) => { const f = 1.7 * x / m + 0.9 * Math.sin(2.6 * y / m + s * 0.7) - s * 0.45; return [f, f / 6]; },
    tunel: ({ x, y, m, s }) => { const f = 2.5 * Math.log2(1 + 6 * Math.max(Math.abs(x) / 1.8, Math.abs(y)) / m) - s * 0.5; return [f, f / 6]; },
    flor: ({ r, a, m, s }) => { const f = 2.6 * r / m + 0.6 * Math.min(1, r / m) * Math.sin(6 * VOLTA * a + s * 0.5) - s * 0.45; return [f, f / 6]; }
};
const NOMES = Object.keys(DESENHOS);
/** Quanto dura cada desenho, e quanto dessa duração é a passagem para o seguinte. */
export const DESENHO_MS = 11_000, PASSAGEM_MS = 3000;
const suave = t => t * t * (3 - 2 * t);
/** O desenho do instante, o seguinte e quanto da passagem já se fez. */
export function desenhosEm(ms) {
    const k = Math.floor(ms / DESENHO_MS), dentro = ms - k * DESENHO_MS;
    return { de: NOMES[k % NOMES.length], para: NOMES[(k + 1) % NOMES.length], parte: suave(Math.max(0, dentro - DESENHO_MS + PASSAGEM_MS) / PASSAGEM_MS) };
}

/** Onde ficam os painéis: a mesma disposição do ecrã principal, a ocupar a janela inteira. */
function molduras(colunas, linhas) {
    if (colunas < 40 || linhas < 9) return [];
    let y = 0;
    return disporPaineis({ colunas, altura: linhas, compacto: linhas < 28, comConsola: true, alvos: 5, horas: 10, aulas: 10, vagas: 12 }).flatMap(fila => {
        let x = 0;
        const paineis = fila.map(({ largura, altura }) => { const p = { x, y, largura, altura }; x += largura; return p; });
        y += fila[0].altura;
        return paineis;
    });
}

let grelha = null;
/** O que cada célula é, para um tamanho de janela: `null` numa luz, ou o carácter da moldura e o lugar dele à volta do painel. */
function grelhaDe(colunas, linhas) {
    if (grelha?.colunas === colunas && grelha.linhas === linhas) return grelha.celulas;
    const celulas = Array.from({ length: linhas }, () => Array(colunas).fill(null));
    for (const { x, y, largura, altura } of molduras(colunas, linhas)) {
        const volta = [...Array.from({ length: largura }, (_, i) => [x + i, y]), ...Array.from({ length: altura - 2 }, (_, i) => [x + largura - 1, y + 1 + i]), ...Array.from({ length: largura }, (_, i) => [x + largura - 1 - i, y + altura - 1]), ...Array.from({ length: altura - 2 }, (_, i) => [x, y + altura - 2 - i])];
        let caminho = 0;
        volta.forEach(([cx, cy], i) => {
            const deLado = cx === x || cx === x + largura - 1, deTopo = cy === y || cy === y + altura - 1;
            const ch = deLado && deTopo ? (cy === y ? (cx === x ? '╭' : '╮') : (cx === x ? '╰' : '╯')) : deTopo ? '─' : '│';
            if (celulas[cy]) celulas[cy][cx] = { ch, lugar: caminho };
            caminho += i && deLado && !deTopo ? 2 : 1; // uma célula é duas vezes mais alta do que larga: a luz corre à mesma velocidade nos quatro lados
        });
    }
    grelha = { colunas, linhas, celulas };
    return celulas;
}

/**
 * A imagem do instante `ms`: por linha, os troços seguidos da mesma cor, `[texto, cor, éMoldura]`. Uma luz ocupa duas colunas, para ficar quadrada, e pinta-se com o fundo.
 * @param {{ ms: number, colunas: number, linhas: number }} p @returns {[string, string, boolean][][]}
 */
export function luzesEm({ ms, colunas, linhas }) {
    const celulas = grelhaDe(colunas, linhas), s = ms / 1000, meioX = colunas / 4, meioY = linhas / 2, { de, para, parte } = desenhosEm(ms), alcance = Math.hypot(meioX, meioY), m = Math.max(4, Math.min(linhas, colunas / 2) / 2);
    return celulas.map((fila, y) => {
        /** @type {[string, string, boolean][]} */
        const trocos = [];
        let cor = '';
        for (let c = 0; c < colunas; c++) {
            const moldura = fila[c];
            if (moldura) {
                const lugar = moldura.lugar / 24 - s * 0.7;
                cor = corDaLuz(lugar / 5 + s * 0.05, 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(lugar * VOLTA)));
            } else if (c % 2 === 0 || c === 0 || fila[c - 1]) {
                const x = Math.floor(c / 2) + 0.5 - meioX, dy = y + 0.5 - meioY, p = { x, y: dy, r: Math.hypot(x, dy), a: Math.atan2(dy, x) / VOLTA, m, s };
                const daBeira = parte * (alcance + m / 2) - p.r, dentro = parte > 0 && daBeira > 0; // a passagem: o desenho seguinte abre do centro, e a beira é escura
                const [luz, tom] = DESENHOS[dentro ? para : de](p), beira = parte > 0 ? Math.min(1, Math.abs(daBeira) / (m / 3)) : 1;
                cor = corDaLuz(tom + s * 0.02, (0.5 + 0.5 * Math.cos(luz * VOLTA)) * beira);
            }
            const ultimo = trocos.at(-1), texto = moldura ? moldura.ch : ' ';
            if (ultimo && ultimo[1] === cor && ultimo[2] === Boolean(moldura)) ultimo[0] += texto; else trocos.push([texto, cor, Boolean(moldura)]);
        }
        return trocos;
    });
}
