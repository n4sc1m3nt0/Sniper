// R586 (D521): a sequência de arranque. Ao abrir o sniper, os painéis ligam-se um a um, pela ordem do ecrã: acende o título e, logo a seguir, aparece o conteúdo, que é o verdadeiro.
// Só se ligam coisas: nenhum valor é inventado. Não atrasa nada: o sniper já está a ler por baixo, e qualquer tecla acaba a sequência. A demonstração e o site começam da mesma maneira. Puro.

/** Quanto dura, do ecrã apagado ao último painel ligado. */
export const ARRANQUE_MS = 1800;
/** O tempo às escuras no princípio, o que separa o título do conteúdo, e o máximo entre dois painéis. */
const ESCURO_MS = 160, CONTEUDO_MS = 140, ENTRE_PAINEIS_MS = 200;

/** Os painéis que ainda não estão ligados no instante `ms`: `apagado`, ou `titulo` com o título aceso e o conteúdo por aparecer. @param {number} ms @param {number[]} ordem os painéis à vista @returns {Map<number, 'apagado' | 'titulo'>} */
export function luzesEm(ms, ordem) {
    const entre = Math.min(ENTRE_PAINEIS_MS, (ARRANQUE_MS - ESCURO_MS - CONTEUDO_MS) / ordem.length), luzes = new Map();
    ordem.forEach((n, i) => { const desde = ms - ESCURO_MS - i * entre; if (desde < 0) luzes.set(n, 'apagado'); else if (desde < CONTEUDO_MS) luzes.set(n, 'titulo'); });
    return luzes;
}
