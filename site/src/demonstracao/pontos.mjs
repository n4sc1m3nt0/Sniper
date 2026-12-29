// R572 (D506): os pontos da curva da ligação (braille), desenhados à medida da célula: com a letra do browser, cada sistema punha-os noutro sítio.
const LUGARES = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]];
/** O caminho SVG com um ponto redondo (traço de comprimento zero) por cada ponto aceso de uma fila de letras braille. @param {string} texto @param {number} largura a da célula @param {number} altura @param {number} [x0] @param {number} [y0] */
export function caminhoDosPontos(texto, largura, altura, x0 = 0, y0 = 0) {
    const n = v => Number(v.toFixed(2));
    return [...texto].flatMap((letra, i) => LUGARES.flatMap(([c, l], bit) => ((letra.codePointAt(0) - 0x2800) >> bit & 1 ? [`M${n(x0 + (i + 0.25 + c / 2) * largura)} ${n(y0 + (l + 0.5) * altura / 4)}h0`] : []))).join('');
}
