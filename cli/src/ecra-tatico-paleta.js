// Paleta de comandos («:») na linguagem tática (R163, T2; D178, D179). A lista e a pesquisa são as do estilo antigo (`paleta.js`, D103 a D105):
// só lista, pesquisa e mostra o comando, nunca o executa; nenhum comando que grava, apaga ou abre o site real.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { filtrarComandos, indiceValido } from './paleta.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica } from './pecas-taticas.js';

export const PALETA_VAZIA = Object.freeze({ texto: '', indice: 0, mostrado: null });
const LINHAS_FIXAS = 8; // cabeçalho (2), linha em branco, COMANDOS, a pesquisa, a dica e o rodapé

/** O que cada tecla faz à paleta aberta. Puro: devolve a paleta nova; o Esc (fechar) é de quem a abriu. */
export function reduzirPaleta(p, { tecla, chave }) {
    const achados = filtrarComandos(p.texto);
    if (chave.return) return { ...p, mostrado: achados[indiceValido(p.indice, achados.length)]?.comando ?? null };
    if (chave.upArrow || chave.downArrow) return { ...p, mostrado: null, indice: indiceValido(p.indice + (chave.upArrow ? -1 : 1), achados.length) };
    if (chave.backspace || chave.delete) return { texto: p.texto.slice(0, -1), indice: 0, mostrado: null };
    if (tecla && !chave.ctrl && !chave.meta && !chave.tab) return { texto: p.texto + tecla, indice: 0, mostrado: null };
    return p;
}

/** @param {{ modo: string, hora?: string, paleta: { texto: string, indice: number, mostrado: string | null }, colunas: number, linhas: number }} props */
export function EcraPaletaTatica({ modo, hora = '', paleta, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const achados = filtrarComandos(paleta.texto);
    const atual = indiceValido(paleta.indice, achados.length);
    const lugares = Math.max(1, linhas - LINHAS_FIXAS);
    const inicio = Math.min(Math.max(0, atual - lugares + 1), Math.max(0, achados.length - lugares));
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'COMANDOS', largura: interior })),
        linha('pesquisa', h(Text, { color: T.texto }, `: ${paleta.texto}▏`)),
        ...(achados.length
            ? achados.slice(inicio, inicio + lugares).map((c, i) => linha(c.nome, h(Text, { color: T.vermelho }, inicio + i === atual ? '▌' : ' '), h(Text, { color: T.texto, bold: inicio + i === atual }, ` ${c.comando}`), h(Text, { color: T.secundario }, `  ${c.descricao}`)))
            : [linha('nenhum', h(Text, { color: T.aviso }, 'Nenhum comando com esse texto.'))]),
        linha('dica', paleta.mostrado
            ? h(Text, { color: T.dados }, `Corre noutro terminal: ${paleta.mostrado}`)
            : h(Text, { color: T.secundario }, '↑↓ escolhe · Enter mostra o comando · Esc fecha')),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.texto }, 'Esc'), h(Text, { color: T.secundario }, ' fechar   '), h(Text, { color: T.texto }, 'Ctrl+C'), h(Text, { color: T.secundario }, ' sai   '), h(Text, { color: T.secundario }, 'a paleta só mostra comandos: nunca os corre'))));
}
