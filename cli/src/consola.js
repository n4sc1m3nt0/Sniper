// A CONSOLA do ecrã de estado (U10, R226; D239 a D241): o fim do `agendador.log` em bruto, seguido em tempo real e sem pausa, para ver o programa a correr
// mesmo que o texto passe depressa de mais para se ler. É o último recurso, não o resumo (esse é o REGISTO). Não filtra por corrida e não reformata as linhas:
// só tira escapes e caracteres de controlo (o texto vem do site e não pode mexer no terminal). Só lê; nunca escreve nem apaga o ficheiro.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { Titulo } from './pecas-taticas.js';
import { lerFim, ultimasLinhas } from './dados-estado.js';
import { limparLinha } from './ensaio.js';

export const LINHAS_DA_CONSOLA = 200;
export const INTERVALO_DA_CONSOLA_MS = 250;

/**
 * @param {string} caminho o `agendador.log`
 * @param {number} [n] quantas linhas do fim
 * @returns {string[]} as últimas `n` linhas não vazias, limpas; sem ficheiro, vazio
 */
export function lerConsola(caminho, n = LINHAS_DA_CONSOLA) {
    return ultimasLinhas(lerFim(caminho), n, Number.MAX_SAFE_INTEGER).map(limparLinha).filter(l => l.trim() !== '');
}

/** @param {{ linhas: string[], largura: number, n: number }} props `n`: quantas linhas cabem por baixo do título */
export function PainelConsola({ linhas, largura, n }) {
    return h(Box, { paddingX: 1, flexDirection: 'column', flexGrow: 1 },
        h(Titulo, { nome: 'CONSOLA', contagem: 'ao vivo', largura }),
        ...(linhas.length ? linhas.slice(-n) : ['à espera de linhas do agendador.log…']).map((l, i) =>
            h(Text, { key: i, wrap: 'truncate-end', color: linhas.length ? T.dados : T.secundario }, l)));
}
