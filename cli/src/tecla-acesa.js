// R583 (D518): a tecla que se acabou de carregar (ou em que se clicou) acende um instante, em qualquer ecrã que a mostre. Só muda a cor: as letras ficam no mesmo lugar. O estado vive aqui,
// à parte da app, para uma tecla não obrigar a desenhar outra vez o ecrã inteiro.
import { createContext, createElement as h, useContext, useEffect, useRef, useState } from 'react';
import { Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { DURACAO_MS } from './animacoes.js';
import { useTeclas } from './saida.js';

export const TeclaAcesaContext = createContext(/** @type {string | null | Set<string>} */ (null));
const GRUPOS = [['1-7', /^[1-7]$/], ['0-9', /^[0-9]$/], ['↑↓', /^[↑↓]$/], ['←→', /^[←→]$/]];
/** Se a tecla escrita no ecrã é a que se carregou. @param {string} escrita @param {string | null | Set<string>} premida */
export const estaAcesa = (escrita, premida) => (premida instanceof Set ? premida.has(escrita) /* R592: no arranque acendem-se todas */ : premida !== null && (escrita === premida || GRUPOS.some(([nome, quais]) => nome === escrita && /** @type {RegExp} */ (quais).test(premida))));

/** O nome de uma tecla como se escreve no ecrã. @param {string} tecla @param {any} chave */
export const nomeDaPremida = (tecla, chave) => (chave.return ? 'Enter' : chave.escape ? 'Esc' : chave.tab ? 'Tab' : chave.upArrow ? '↑' : chave.downArrow ? '↓' : chave.leftArrow ? '←' : chave.rightArrow ? '→' : tecla === ' ' ? 'Espaço' : tecla);

/** Uma tecla num rodapé. `props`: as cores que tem quando está apagada. */
export function LetraDaTecla({ tecla, children = tecla, ...props }) {
    const acesa = estaAcesa(tecla, useContext(TeclaAcesaContext));
    return h(Text, { color: T.marca, ...props, ...(acesa ? { color: T.fundo, backgroundColor: T.marca } : {}) }, children);
}

/** Ouve o teclado e diz a todos os ecrãs que tecla está acesa. `acender`: onde fica a função que acende a de um clique. @param {{ ativo: boolean, acender?: { current: any }, children?: any }} props */
export function ComTeclas({ ativo, acender, children }) {
    const [acesa, definir] = useState(/** @type {string | null} */ (null)), relogio = useRef(/** @type {any} */ (null));
    const carregar = (/** @type {string} */ nome) => {
        if (!ativo || !nome) return;
        clearTimeout(relogio.current);
        definir(nome);
        relogio.current = setTimeout(() => definir(null), DURACAO_MS.tecla);
    };
    useTeclas((tecla, chave) => carregar(nomeDaPremida(tecla, chave)));
    if (acender) acender.current = carregar;
    useEffect(() => () => clearTimeout(relogio.current), []);
    return h(TeclaAcesaContext.Provider, { value: acesa }, children);
}
