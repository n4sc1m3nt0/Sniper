// R572 (D506): o que os painéis usam para escrever uma linha: cortar à medida, dar cor e juntar bocados. Sem estado e sem medidas próprias.
import { createElement as h, Fragment } from 'react';
import { Text } from 'ink';
import { ASPETO as T } from './aspeto.js';

export const comprimento = s => [...String(s)].length;
export const caber = (s, n) => { const l = [...String(s)]; return l.length > n ? (n > 0 ? `${l.slice(0, n - 1).join('')}…` : '') : l.join('') + ' '.repeat(n - l.length); };
export const t = (texto, cor = T.texto, mais = {}) => h(Text, { color: cor, ...mais }, texto);
export const linha = (chave, ...partes) => h(Text, { key: chave, wrap: 'truncate-end' }, ...partes.map((p, i) => h(Fragment, { key: i }, p)));
/** Nome à esquerda, valor à direita, sem nunca passar da largura: corta-se primeiro o nome. Devolve os bocados, para se porem dois na mesma linha. */
export const bocadosDoPar = (largura, nome, valor, cor = T.texto, corDoNome = T.secundario) => {
    const v = caber(valor, Math.min(comprimento(valor), largura)), espaco = largura - comprimento(v);
    return [t(espaco > 1 ? `${caber(nome, espaco - 1)} ` : ' '.repeat(espaco), corDoNome), t(v, cor)];
};
/** A hora local de um instante, «09:41», ou `null`. */
export const horaDe = iso => { const d = new Date(iso ?? ''); return Number.isNaN(d.getTime()) ? null : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
