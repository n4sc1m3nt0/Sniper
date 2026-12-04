// Paleta de comandos («:») na linguagem tática (R163, T2; D178, D179). A lista e a pesquisa são as do estilo antigo (`paleta.js`, D103 a D105):
// só lista, pesquisa e mostra o comando, nunca o executa; nenhum comando que grava, apaga ou abre o site real.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { filtrarComandos, indiceValido } from './paleta.js';
import { editarComTecla, colarVisivel } from './campo-texto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica, realce, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas-taticas.js';

export const PALETA_VAZIA = Object.freeze({ texto: '', cursor: 0, indice: 0, mostrado: null });
const LINHAS_FIXAS = 8; // cabeçalho (2), linha em branco, COMANDOS, a pesquisa, a dica e o rodapé

/** O que cada tecla faz à paleta aberta. Puro: devolve a paleta nova; o Esc (fechar) é de quem a abriu. */
export function reduzirPaleta(p, { tecla, chave }) {
    const achados = filtrarComandos(p.texto);
    if (chave.return) return { ...p, mostrado: achados[indiceValido(p.indice, achados.length)]?.comando ?? null };
    if (chave.upArrow || chave.downArrow) return { ...p, mostrado: null, indice: indiceValido(p.indice + (chave.upArrow ? -1 : 1), achados.length) };
    const campo = { t: p.texto, c: Math.min(p.cursor ?? p.texto.length, p.texto.length) };
    const novo = editarComTecla(campo, tecla, chave);
    if (!novo) return p;
    if (chave.leftArrow || chave.rightArrow) return { ...p, cursor: novo.c }; // mexer o cursor não muda a escolha nem esconde o comando
    return { texto: novo.t, cursor: novo.c, indice: 0, mostrado: null };
}

/** Um colado na pesquisa (R203, U3c, D193): limpo, no cursor; se ficar vazio, a paleta fica como estava. O Enter do colado não mostra nada. */
export function colarNaPaleta(p, colado) {
    const campo = { t: p.texto, c: Math.min(p.cursor ?? p.texto.length, p.texto.length) };
    const novo = colarVisivel(campo, colado);
    return novo === campo ? p : { texto: novo.t, cursor: novo.c, indice: 0, mostrado: null };
}

/** O painel da direita nos ecrãs largos (R217, U6i): o comando escolhido com a descrição inteira, a quebrar linha em vez de cortada na lista. */
function PainelDoComando({ comando, indice, total }) {
    return h(Box, { flexDirection: 'column', width: DIREITA },
        h(Titulo, { nome: 'SELECIONADO', contagem: `${indice + 1}/${total}`, largura: DIREITA }),
        h(Text, { bold: true, color: T.texto, wrap: 'wrap' }, comando.comando),
        h(Box, { marginTop: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, comando.descricao)),
        h(Box, { marginTop: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, 'Enter mostra o comando; corre-o tu noutro terminal.')));
}

/** @param {{ modo: string, hora?: string, paleta: { texto: string, cursor?: number, indice: number, mostrado: string | null }, colunas: number, linhas: number }} props */
export function EcraPaletaTatica({ modo, hora = '', paleta, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const achados = filtrarComandos(paleta.texto);
    const atual = indiceValido(paleta.indice, achados.length);
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS && achados.length > 0; // R217 (U6i): duas colunas; sem resultados não há painel e fica uma só
    const esq = largo ? colunas - DIREITA - 1 : colunas;
    const larguraEsq = esq - 2;
    const lugares = Math.max(1, linhas - LINHAS_FIXAS);
    const inicio = Math.min(Math.max(0, atual - lugares + 1), Math.max(0, achados.length - lugares));
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const linhaDaLista = (chave, selecionada, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Box, realce(selecionada), h(Text, { wrap: 'truncate-end' }, ...filhos)));
    const corpo = [
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'COMANDOS', largura: larguraEsq })),
        linha('pesquisa', h(Text, { color: T.texto }, `: ${paleta.texto.slice(0, paleta.cursor ?? paleta.texto.length)}▏${paleta.texto.slice(paleta.cursor ?? paleta.texto.length)}`)),
        ...(achados.length
            ? achados.slice(inicio, inicio + lugares).map((c, i) => linhaDaLista(c.nome, inicio + i === atual, h(Text, { color: T.marca }, inicio + i === atual ? '▌' : ' '), h(Text, { color: T.texto, bold: inicio + i === atual }, ` ${c.comando}`), ...(largo ? [] : [h(Text, { color: T.secundario }, `  ${c.descricao}`)])))
            : [linha('nenhum', h(Text, { color: T.aviso }, 'Nenhum comando com esse texto.'))]),
        linha('dica', paleta.mostrado
            ? h(Text, { color: T.dados }, `Corre noutro terminal: ${paleta.mostrado}`)
            : h(Text, { color: T.secundario }, '↑↓ escolhe · Enter mostra o comando · Esc fecha'))
    ];
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        largo
            ? h(Box, { key: 'corpo', paddingRight: 1 }, h(Box, { flexDirection: 'column', width: esq }, ...corpo), h(PainelDoComando, { comando: achados[atual], indice: atual, total: achados.length }))
            : h(Box, { key: 'corpo', flexDirection: 'column' }, ...corpo),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.marca }, 'Esc'), h(Text, { color: T.secundario }, ' fechar   '), h(Text, { color: T.marca }, 'Ctrl+C'), h(Text, { color: T.secundario }, ' sair   '), h(Text, { color: T.secundario }, 'a paleta só mostra comandos: nunca os corre'))));
}
