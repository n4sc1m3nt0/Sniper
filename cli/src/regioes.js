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
