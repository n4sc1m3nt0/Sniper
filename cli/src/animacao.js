// R580 (D514): o movimento dos painéis na demonstração. Tudo sai do relógio do ciclo (`estado.animacao.ms`): sem ele, estas funções devolvem o que receberam, e por isso o sniper a sério e o
// movimento reduzido nunca mostram uma luz que não seja informação. Puro: sem estado e sem temporizadores.
import { t } from './escrita.js';
import { PONTOS } from './movimento.js';

const canais = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16));
const FEITAS = new Map();
/** Uma cor mais perto do branco. Em dez passos, para as mesmas cores se repetirem. @param {string} cor @param {number} parte de 0 a 1 */
export function clarear(cor, parte) {
    const passo = Math.round(Math.max(0, Math.min(1, parte)) * 10), chave = `${cor}${passo}`;
    if (!passo) return cor;
    if (!FEITAS.has(chave)) FEITAS.set(chave, `#${canais(cor).map(c => Math.round(c + (255 - c) * passo / 10).toString(16).padStart(2, '0')).join('')}`);
    return FEITAS.get(chave);
}

/** Ondas de luz seguidas, uma a cada `periodo`: 1 no centro de cada uma, 0 longe. @param {number} ms @param {number} onde o lugar, na mesma unidade do período @param {{ periodo: number, largura: number, msPorPasso: number }} como */
export function onda(ms, onde, { periodo, largura, msPorPasso }) {
    const longe = (((ms / msPorPasso - onde) % periodo) + periodo) % periodo;
    return Math.max(0, 1 - Math.min(longe, periodo - longe) / largura);
}

/** A imagem do spinner deste instante. */
export const roda = ms => PONTOS[Math.floor(ms / 90) % PONTOS.length];
/** Qual de `n` está na vez dela, `cada` ms cada um. */
export const aVez = (ms, n, cada) => (n > 0 ? Math.floor(ms / cada) % n : -1);

const CAUDA = 6, PAUSA = 10, MS_POR_CELULA = 28;
/**
 * Um texto com um reflexo a percorrê-lo. `desde` e `total`: onde fica dentro de uma linha maior, para o reflexo atravessar várias peças como se fossem uma só.
 * @param {string} texto @param {string} cor @param {number | undefined} ms @param {{ desde?: number, total?: number, atraso?: number, mais?: any }} [como] @returns {any[]}
 */
export function reflexo(texto, cor, ms, { desde = 0, total = [...texto].length, atraso = 0, mais = {} } = {}) {
    if (ms === undefined || !texto) return [t(texto, cor, mais)];
    const letras = [...texto], periodo = total + CAUDA + PAUSA, frente = (((ms / MS_POR_CELULA - atraso) % periodo) + periodo) % periodo - desde;
    const de = Math.max(0, Math.min(letras.length, Math.ceil(frente - CAUDA))), ate = Math.max(de, Math.min(letras.length, Math.floor(frente) + 1));
    return [[letras.slice(0, de).join(''), cor], ...letras.slice(de, ate).map((c, k) => [c, clarear(cor, 0.75 * (1 - (frente - de - k) / CAUDA))]), [letras.slice(ate).join(''), cor]].filter(([x]) => x).map(([x, c]) => t(x, c, mais));
}
