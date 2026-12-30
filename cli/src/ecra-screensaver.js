// R591 (D525): desenha as luzes do screensaver (`luzes.js`) no ecrã inteiro.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { luzesEm } from './luzes.js';

const escritas = new Map();
/** As cores são poucas centenas e repetem-se em todas as imagens. */
const rgb = cor => { let s = escritas.get(cor); if (!s) escritas.set(cor, s = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(';')); return s; };
const FUNDO = `48;2;${rgb(T.fundo)}`;
/** Em 24 bits a linha escreve-se já com as cores: são milhares de luzes por imagem, e um elemento por cada troço era lento. */
const emLinha = trocos => `${trocos.map(([texto, cor, moldura]) => `\u001B[${moldura ? `38;2;${rgb(cor)};${FUNDO}` : `48;2;${rgb(cor)}`}m${texto}`).join('')}\u001B[39;49m`;

/** @param {{ ms: number, colunas: number, linhas: number }} p */
export function EcraScreensaver({ ms, colunas, linhas }) {
    const direto = process.env.FORCE_COLOR === '3';
    const linha = direto // o `ink-text` é o elemento por baixo do `Text`, sem a passagem que volta a escrever as cores: a linha já as traz
        ? (trocos, y) => h('ink-text', { key: y, style: { flexGrow: 0, flexShrink: 0, textWrap: 'truncate-end' } }, emLinha(trocos))
        : (trocos, y) => h(Text, { key: y, wrap: 'truncate-end' }, ...trocos.map(([texto, cor, moldura], i) => h(Text, { key: i, color: moldura ? cor : undefined, backgroundColor: moldura ? T.fundo : cor }, texto)));
    return h(Box, { flexDirection: 'column', width: colunas, height: linhas, overflow: 'hidden' }, ...luzesEm({ ms, colunas, linhas }).map(linha));
}
