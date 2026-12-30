// R596 (D539): os elementos principais dos painéis ampliados em janelas largas que não são um gráfico nem o relógio: placas de cor lado a lado, como as de um painel de instrumentos, e barras altas.
import { ASPETO as T, misturar } from './aspeto.js';
import { caber, comprimento, linha, t } from './escrita.js';
import { celulas } from './pecas.js';
import { TAMANHOS_DOS_ALGARISMOS, algarismos } from './paineis.js';

/** O espaço entre duas placas. */
export const ENTRE_PLACAS = 3;
/** As larguras de `n` placas numa linha: as mesmas das colunas da fila de baixo, com o que sobra da divisão na última. */
export const largurasDasPlacas = (largura, n) => { const util = largura - ENTRE_PLACAS * (n - 1), cada = Math.floor(util / n); return Array.from({ length: n }, (_, k) => cada + (k === n - 1 ? util % n : 0)); };

/** Bocados `[texto, cor, forte]` numa linha com `largura` células, todas com o fundo da placa; um `█` pinta-se com a cor dele. */
function preencher(bocados, largura, fundo) {
    let livre = largura;
    const feitos = bocados.flatMap(([texto, cor = T.texto, forte = false]) => {
        const x = comprimento(texto) <= livre ? texto : caber(texto, livre);
        livre -= comprimento(x);
        return x.split(/(█+)/u).filter(Boolean).map(p => (p[0] === '█' ? celulas(p.length, cor) : t(p, cor, { backgroundColor: fundo, bold: forte })));
    });
    return [...feitos, ...(livre > 0 ? [t(' '.repeat(livre), T.texto, { backgroundColor: fundo })] : [])];
}
/** `[nome, valor]` nas pontas de uma linha com `l` células. */
export const nasPontas = (l, [nome, corDoNome, forte], [valor = '', corDoValor = T.secundario] = []) => { const v = comprimento(valor) + 2 + comprimento(nome) <= l ? valor : ''; return [[nome, corDoNome, forte], [' '.repeat(Math.max(0, l - comprimento(nome) - comprimento(v)))], [v, corDoValor]]; };

/**
 * Placas lado a lado, com a mesma altura: uma barra da cor à esquerda e o fundo esbatido da mesma cor. @param {string} chave
 * @param {{ cor: string, parte?: number, largura: number, linhas: any[][] }[]} placas cada linha é uma lista de bocados @param {number} altura
 */
export const placas = (chave, quais, altura) => Array.from({ length: altura }, (_, y) => linha(`${chave}${y}`, ...quais.flatMap(({ cor, parte = 0.2, largura, linhas }, k) => [
    ...(k ? [' '.repeat(ENTRE_PLACAS)] : []), celulas(1, cor, '▌'), ...preencher([['  '], ...(linhas[y] ?? [])], largura - 1, misturar(cor, parte))])));
/** A largura do texto dentro de uma placa. */
export const dentroDaPlaca = largura => largura - 5;

/** Um número nos maiores algarismos que cabem em `largura` por `altura`, ou nada. */
export function numeroGrande(texto, largura, altura) {
    for (const tamanho of TAMANHOS_DOS_ALGARISMOS) { const g = algarismos(texto, tamanho); if (g && g.length <= altura && comprimento(g[0]) <= largura) return g; }
    return null;
}

/** Uma barra com várias linhas de altura, cheia até `parte`: a parte vazia fica com a mesma cor, esbatida. */
export function barraAlta(chave, parte, cor, largura, altura) {
    const cheias = parte > 0 ? Math.max(1, Math.min(largura, Math.round(parte * largura))) : 0;
    return Array.from({ length: altura }, (_, y) => linha(`${chave}.${y}`, ...(cheias ? [celulas(cheias, cor)] : []), ...(largura > cheias ? [celulas(largura - cheias, misturar(cor, 0.14), ' ')] : [])));
}
