// R592 (D527): o screensaver é o ecrã principal, com as peças a mexer-se sozinhas (`mostrador.js`).
import { createElement as h } from 'react';
import { EcraEstado } from './ecra-estado.js';
import { estadoDoMostrador } from './mostrador.js';

const TECLAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'c', 'r']);

/** @param {{ ms: number, colunas: number, linhas: number }} p */
export function EcraScreensaver({ ms, colunas, linhas }) {
    const estado = estadoDoMostrador(ms);
    return h(EcraEstado, { estado, colunas, linhas, vivas: TECLAS, foco: estado.animacao.moldura });
}
