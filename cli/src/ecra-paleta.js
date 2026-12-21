// Paleta de comandos («:») no aspeto da CLI (R163, T2; D178, D179). A lista e a pesquisa estão em `paleta.js` (D104, D105).
// R532 (D461): o Enter corre o comando escolhido (o App pede-o à entrada, que dá o terminal ao comando e volta no fim). Os comandos
// com cuidado pedem um segundo Enter, com o aviso à vista. O que se escreve a seguir ao nome de um comando são os argumentos dele.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { filtrarComandos, indiceValido, lerPesquisa, GRUPOS } from './paleta.js';
import { editarComTecla, colarVisivel } from './campo-texto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';

export const PALETA_VAZIA = Object.freeze({ texto: '', cursor: 0, indice: 0, confirmar: null, correr: null });
const LINHAS_FIXAS = 8; // cabeçalho (2), linha em branco, COMANDOS, a pesquisa, a dica e o rodapé

/** O comando como se corre, com os argumentos. @param {string} nome @param {string[]} argumentos */
export const linhaDoComando = (nome, argumentos = []) => `npm run ${nome}${argumentos.length ? ` -- ${argumentos.join(' ')}` : ''}`;

/**
 * O que cada tecla faz à paleta aberta. Puro: devolve a paleta nova; o Esc (fechar) é de quem a abriu. Com `correr` preenchido, quem
 * a abriu corre o comando (D461).
 * @param {any} p @param {{ tecla: string, chave: any }} t @param {{ comDesenvolvimento?: boolean }} [opcoes]
 */
export function reduzirPaleta(p, { tecla, chave }, opcoes = {}) {
    const achados = filtrarComandos(p.texto, opcoes);
    if (chave.return) {
        const c = achados[indiceValido(p.indice, achados.length)];
        if (!c) return p;
        if (c.cuidado && p.confirmar !== c.nome) return { ...p, confirmar: c.nome, correr: null };
        return { ...p, confirmar: null, correr: { nome: c.nome, argumentos: lerPesquisa(p.texto).argumentos } };
    }
    if (chave.upArrow || chave.downArrow) return { ...p, confirmar: null, correr: null, indice: indiceValido(p.indice + (chave.upArrow ? -1 : 1), achados.length) };
    const campo = { t: p.texto, c: Math.min(p.cursor ?? p.texto.length, p.texto.length) };
    const novo = editarComTecla(campo, tecla, chave);
    if (!novo) return p;
    if (chave.leftArrow || chave.rightArrow) return { ...p, cursor: novo.c }; // mexer o cursor não muda a escolha
    return { texto: novo.t, cursor: novo.c, indice: 0, confirmar: null, correr: null };
}

/** Um colado na pesquisa (R203, U3c, D193): limpo, no cursor; se ficar vazio, a paleta fica como estava. O Enter do colado não corre nada. */
export function colarNaPaleta(p, colado) {
    const campo = { t: p.texto, c: Math.min(p.cursor ?? p.texto.length, p.texto.length) };
    const novo = colarVisivel(campo, colado);
    return novo === campo ? p : { texto: novo.t, cursor: novo.c, indice: 0, confirmar: null, correr: null };
}

/** O painel da direita nos ecrãs largos (R217, U6i): o comando escolhido com a descrição inteira, a quebrar linha em vez de cortada na lista. */
function PainelDoComando({ comando, indice, total, argumentos }) {
    return h(Box, { flexDirection: 'column', width: DIREITA },
        h(Titulo, { nome: GRUPOS[comando.grupo], contagem: `${indice + 1}/${total}`, largura: DIREITA }),
        h(Text, { bold: true, color: T.texto, wrap: 'wrap' }, linhaDoComando(comando.nome, argumentos)),
        h(Box, { marginTop: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, comando.descricao)),
        ...(comando.cuidado ? [h(Box, { key: 'cuidado', marginTop: 1 }, h(Text, { color: T.aviso, wrap: 'wrap' }, comando.cuidado))] : []),
        h(Box, { marginTop: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, 'Enter corre-o aqui: o sniper dá-lhe o terminal e volta quando acabar.')));
}

/** @param {{ modo: string, hora?: string, paleta: { texto: string, cursor?: number, indice: number, confirmar?: string | null }, colunas: number, linhas: number, comDesenvolvimento?: boolean }} props */
export function EcraPaleta({ modo, hora = '', paleta, colunas, linhas, comDesenvolvimento = false }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas, q: false });
    const interior = colunas - 2;
    const achados = filtrarComandos(paleta.texto, { comDesenvolvimento });
    const { argumentos } = lerPesquisa(paleta.texto);
    const aConfirmar = paleta.confirmar ? achados.find(c => c.nome === paleta.confirmar) : null;
    const atual = indiceValido(paleta.indice, achados.length);
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS && achados.length > 0; // R217 (U6i): duas colunas; sem resultados não há painel e fica uma só
    const esq = largo ? colunas - DIREITA - 1 : colunas;
    const larguraEsq = esq - 2;
    const lugares = Math.max(1, linhas - LINHAS_FIXAS - (aConfirmar ? 1 : 0)); // à espera do segundo Enter, o aviso tem uma linha sua
    const inicio = Math.min(Math.max(0, atual - lugares + 1), Math.max(0, achados.length - lugares));
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const linhaDaLista = (chave, selecionada, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Box, realce(selecionada), h(Text, { wrap: 'truncate-end' }, ...filhos)));
    const corpo = [
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'Comandos', largura: larguraEsq })),
        linha('pesquisa', h(Text, { color: T.texto }, `: ${paleta.texto.slice(0, paleta.cursor ?? paleta.texto.length)}▏${paleta.texto.slice(paleta.cursor ?? paleta.texto.length)}`)),
        ...(achados.length
            ? achados.slice(inicio, inicio + lugares).map((c, i) => linhaDaLista(c.nome, inicio + i === atual, h(Text, { color: T.marca }, inicio + i === atual ? '▌' : ' '), h(Text, { color: T.texto, bold: inicio + i === atual }, ` ${c.nome}`), h(Text, { color: c.cuidado ? T.aviso : T.secundario }, c.cuidado ? '  !' : ''), ...(largo ? [] : [h(Text, { color: T.secundario }, `  ${c.descricao}`)])))
            : [linha('nenhum', h(Text, { color: T.aviso }, 'Nenhum comando com esse texto.'))]),
        ...(aConfirmar ? [linha('cuidado', h(Text, { color: T.aviso, bold: true }, `! ${aConfirmar.cuidado}`))] : []),
        linha('dica', aConfirmar
            ? h(Text, { color: T.aviso }, `Enter outra vez corre «${linhaDoComando(aConfirmar.nome, argumentos)}» · ↑↓ desiste`)
            : h(Text, { color: T.secundario }, '↑↓ escolhe · Enter corre · depois do nome, os argumentos · Esc fecha'))
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        largo
            ? h(Box, { key: 'corpo', paddingRight: 1 }, h(Box, { flexDirection: 'column', width: esq }, ...corpo), h(PainelDoComando, { comando: achados[atual], indice: atual, total: achados.length, argumentos }))
            : h(Box, { key: 'corpo', flexDirection: 'column' }, ...corpo),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.marca }, 'Esc'), h(Text, { color: T.secundario }, ' fechar   '), h(Text, { color: T.marca }, 'Ctrl+C'), h(Text, { color: T.secundario }, ' sair   '), h(Text, { color: T.secundario }, 'o comando corre aqui e o sniper volta no fim'))));
}
