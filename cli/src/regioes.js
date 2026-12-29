// Regiões (R313, U12c-1, D268): a base das regiões clicáveis. Sem React e sem terminal; só aritmética sobre posições.
// Coordenadas como as do rato SGR: colunas e linhas a partir de 1, relativas ao canto de cima à esquerda do ecrã da app.
// Uma região é `{ id, x, y, largura, altura }`. Nada aqui acciona nada: diz só «que região cobre este ponto?» e «onde está este nó?».
// O que um clique FAZ nunca passa por aqui, e nunca por clique o que tem efeito fora do ecrã (D268).

/**
 * A região que cobre o ponto (a última da lista ganha, por ser a desenhada por cima). A esquerda e o topo entram; a direita e o fundo não.
 * Regiões inválidas ou vazias (largura ou altura 0 ou negativa) nunca acertam, pela própria aritmética, e nada lança.
 * @param {ReadonlyArray<{ id: string, x: number, y: number, largura: number, altura: number } | null | undefined> | undefined} regioes
 * @param {number} x coluna do rato, a partir de 1
 * @param {number} y linha do rato, a partir de 1
 * @returns {{ id: string, x: number, y: number, largura: number, altura: number } | null}
 */
export function regiaoEm(regioes, x, y) {
    if (!Array.isArray(regioes) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    for (let i = regioes.length - 1; i >= 0; i -= 1) {
        const regiao = regioes[i];
        if (!regiao || ![regiao.x, regiao.y, regiao.largura, regiao.altura].every(Number.isFinite)) continue;
        if (x >= regiao.x && x < regiao.x + regiao.largura && y >= regiao.y && y < regiao.y + regiao.altura) return regiao;
    }
    return null;
}

/**
 * A posição de um nó do Ink NO ECRÃ. O Ink (`useBoxMetrics`, `getComputedLayout`) só dá a posição relativa ao pai; somam-se as dos
 * antepassados (cada `left` e `top` já inclui o padding e a borda do pai). Dá `null`, sem lançar, para o que não for um nó medido.
 * @param {any} no o nó que o `ref` de uma `Box` do Ink guarda
 * @returns {{ x: number, y: number, largura: number, altura: number } | null}
 */
export function posicaoAbsoluta(no) {
    try {
        const proprio = no?.yogaNode?.getComputedLayout?.();
        if (!proprio) return null;
        let x = 0;
        let y = 0;
        for (let atual = no; atual; atual = atual.parentNode) {
            const camada = atual.yogaNode?.getComputedLayout?.();
            if (camada) { x += camada.left; y += camada.top; }
        }
        return { x: x + 1, y: y + 1, largura: proprio.width, altura: proprio.height };
    } catch {
        return null;
    }
}

/**
 * As regiões das linhas da lista de alvos (R315, U12c-3): uma linha por alvo, uma por baixo da outra, a começar em `x`, `y` (a primeira
 * linha da lista, a partir de 1), todas com a largura da lista. Com `indices` (R317: uma lista cortada), o id leva o índice real de cada linha visível em vez da posição. O id é o `prefixo` (`alvo`, ou `linha` nas Configurações, R316) e o índice. Sem alvos, ou com medida inválida, não há regiões. Nunca lança.
 * @param {{ quantidade?: number, indices?: number[], x?: number, y?: number, largura?: number, prefixo?: string }} [medida]
 * @returns {{ id: string, x: number, y: number, largura: number, altura: number }[]}
 */
export function regioesDosAlvos({ quantidade, indices, x, y, largura, prefixo = 'alvo' } = {}) {
    const lista = Array.isArray(indices) ? indices : Number.isFinite(quantidade) && quantidade > 0 ? Array.from({ length: Math.floor(quantidade) }, (_, i) => i) : [];
    if (![x, y, largura].every(Number.isFinite) || largura <= 0) return [];
    return lista.map((indice, i) => ({ id: `${prefixo}:${indice}`, x, y: y + i, largura, altura: 1 }));
}

/** As teclas do rodapé que só ABREM um ecrã. `Ctrl+C` (sai) e `↑↓` (escolhem) ficam de fora, e nunca por clique o que tem efeito fora do ecrã (D268). */
export const TECLAS_CLICAVEIS = new Set(['?', 'd', '/', 'e', 'i', 'r', 'c']);

/**
 * As regiões das teclas clicáveis de um rodapé de uma linha, como o `Rodape` as desenha: `tecla nome`, separadas por `entre` espaços, a
 * começar em `x`. Uma região que o rodapé corta (`largura` colunas visíveis) fica só com o que se vê; a que já não aparece não existe.
 * Nunca lança.
 * @param {{ teclas?: ReadonlyArray<readonly [string, string]>, x: number, y: number, largura: number, entre?: number }} medida `x` e `y`: onde o rodapé começa, a partir de 1
 * @returns {{ id: string, x: number, y: number, largura: number, altura: number }[]}
 */
export function regioesDoRodape({ teclas, x, y, largura, entre = 2 } = /** @type {any} */ ({})) {
    if (!Array.isArray(teclas) || ![x, y, largura].every(Number.isFinite)) return [];
    const regioes = [];
    let deslocamento = 0;
    teclas.forEach(([tecla, nome], i) => {
        if (i) deslocamento += entre;
        const inicio = x + deslocamento;
        const comprimento = [...tecla].length + 1 + [...nome].length;
        deslocamento += comprimento;
        const visivel = Math.min(comprimento, x + largura - inicio);
        if (TECLAS_CLICAVEIS.has(tecla) && visivel > 0) regioes.push({ id: tecla, x: inicio, y, largura: visivel, altura: 1 });
    });
    return regioes;
}
