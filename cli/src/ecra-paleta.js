// Paleta de comandos («/») no aspeto da CLI (R163, T2; D178, D179). A lista e a pesquisa estão em `paleta.js` (D104, D105).
// R532 (D461): o Enter corre o comando escolhido; desde a R558 (D486), no ecrã dele, dentro do sniper (`ecra-comando.js`). Os comandos
// com cuidado pedem um segundo Enter, com o aviso à vista. O que se escreve a seguir ao nome de um comando são os argumentos dele.
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { LetraDaTecla } from './tecla-acesa.js';
import { ASPETO as T } from './aspeto.js';
import { COMANDOS, filtrarComandos, indiceValido, lerPesquisa, GRUPOS } from './paleta.js';
import { editarComTecla, colarVisivel } from './campo-texto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, MIN_COLUNAS, MIN_LINHAS, Corpo, Painel, quebrarEmLinhas } from './pecas.js';

export const PALETA_VAZIA = Object.freeze({ texto: '', cursor: 0, indice: 0, confirmar: null, correr: null, nota: null });
const LINHAS_FIXAS = 8; // cabeçalho (2), linha em branco, COMANDOS, a pesquisa, a dica e o rodapé

/** O comando como se corre, com os argumentos. @param {string} nome @param {string[]} argumentos */
export const linhaDoComando = (nome, argumentos = []) => COMANDOS.find(c => c.nome === nome)?.interno ? `/${nome}` : `npm run ${nome}${argumentos.length ? ` -- ${argumentos.join(' ')}` : ''}`;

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
        if (c.cuidado && p.confirmar !== c.nome) return { ...p, confirmar: c.nome, correr: null, nota: null };
        return { ...p, confirmar: null, nota: null, correr: { nome: c.nome, argumentos: lerPesquisa(p.texto).argumentos } };
    }
    if (chave.upArrow || chave.downArrow) return { ...p, confirmar: null, correr: null, nota: null, indice: indiceValido(p.indice + (chave.upArrow ? -1 : 1), achados.length) };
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

/** Os nomes alinhados: o que vem a seguir começa na mesma coluna em todas as linhas. */
const colunaDoNome = achados => Math.max(...achados.map(c => c.nome.length)) + 1;

/**
 * Os ecrãs largos (R217, U6i; R570, D504, como na maquete): à esquerda a pesquisa e a lista, à direita o comando escolhido, com a descrição inteira, e como se corre.
 */
function PaletaEmPaineis({ paleta, achados, total, atual, argumentos, aConfirmar, colunas, altura, pesquisa }) {
    const esq = Math.min(48, Math.max(38, Math.floor(colunas * 0.42))), dir = colunas - esq, i = dir - 4, c = achados[atual];
    const lugares = altura - 4, inicio = Math.min(Math.max(0, atual - lugares + 1), Math.max(0, achados.length - lugares));
    const campo = (nome, valor, cor = T.texto) => h(Text, { key: nome, wrap: 'truncate-end' }, h(Text, { color: T.secundario }, nome.padEnd(13)), h(Text, { color: cor }, valor));
    const descricao = quebrarEmLinhas(c.descricao, i), cuidado = c.cuidado ? quebrarEmLinhas(`⚠ ${c.cuidado}`, i) : [];
    const doComando = Math.min(altura - 7, descricao.length + cuidado.length + (cuidado.length ? 1 : 0) + 6);
    const vizinhos = achados.length > 1 ? achados.slice(1).map((_, n) => achados[(atual + 1 + n) % achados.length]) : [], livre = altura - doComando - 6, dosSeguintes = vizinhos.length && livre >= 5 ? livre : 0; // R573 (D507): com linhas livres, o que fazem os comandos seguintes da lista
    return h(Box, { key: 'corpo', height: altura, flexShrink: 0 },
        h(Painel, { nome: 'Comandos', nota: `${achados.length} de ${total}`, largura: esq, altura, folga: 0 }, h(Box, { paddingX: 1 }, pesquisa), h(Text, null, ' '),
            ...achados.slice(inicio, inicio + lugares).map((x, n) => { const sel = inicio + n === atual; return h(Box, { key: x.nome, paddingX: 1 }, h(Box, realce(sel), h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.marca }, sel ? '▌' : ' '), h(Text, { color: T.texto, bold: sel }, ` ${x.nome.padEnd(colunaDoNome(achados))}`), h(Text, { color: T.aviso }, x.cuidado ? '⚠ ' : '  '), h(Text, { color: T.secundario }, GRUPOS[x.grupo])))); })),
        h(Box, { flexDirection: 'column', width: dir },
            h(Painel, { nome: linhaDoComando(c.nome, argumentos), nota: `${atual + 1}/${achados.length}`, largura: dir, altura: doComando, tom: aConfirmar ? T.aviso : undefined },
                ...descricao.map((l, n) => h(Text, { key: `d${n}`, color: T.texto }, l)), h(Text, { key: 'sp' }, ' '), ...(cuidado.length ? [...cuidado.map((l, n) => h(Text, { key: `a${n}`, color: T.aviso }, l)), h(Text, { key: 'sp2' }, ' ')] : []),
                campo('Grupo', GRUPOS[c.grupo]), campo('Argumentos', argumentos.length ? argumentos.join(' ') : 'nenhum', argumentos.length ? T.texto : T.secundario),
                campo('Confirmação', aConfirmar ? 'Enter outra vez corre o comando' : c.cuidado ? 'pede um segundo Enter' : c.pedeSim ? 'pede o «sim» escrito' : 'não é necessária', c.cuidado || c.pedeSim ? T.aviso : T.secundario)),
            h(Painel, { nome: 'Execução', largura: dir, altura: altura - doComando - dosSeguintes },
                ...[...(paleta.nota ? quebrarEmLinhas(`⚠ ${paleta.nota}`, i).map(l => h(Text, { key: l, color: T.aviso, wrap: 'truncate-end' }, l)) : (c.pedeSim ? ['Abre um ecrã próprio.', 'Mostra o que é apagado e o que é mantido.', 'Nada é apagado sem confirmação.'] : c.interno ? ['Abre no ecrã principal.', 'Não lê, não grava e não envia nada.', 'Qualquer tecla fecha a demonstração.'] : ['O comando corre no próprio sniper.', 'A saída aparece em direto e aceita respostas.', 'Os argumentos escrevem-se a seguir ao nome.', 'Durante a execução, Esc interrompe o comando.']).map(l => h(Text, { key: l, color: T.secundario, wrap: 'truncate-end' }, l)))].slice(0, altura - doComando - dosSeguintes - 2)),
            dosSeguintes ? h(Painel, { nome: 'Comandos seguintes', largura: dir, altura: dosSeguintes }, ...vizinhos.slice(0, dosSeguintes - 2).map(x => h(Text, { key: x.nome, wrap: 'truncate-end' }, h(Text, { color: T.texto }, x.nome.padEnd(colunaDoNome(vizinhos) + 1)), h(Text, { color: T.secundario }, x.descricao)))) : null));
}

/** @param {{ modo: string, hora?: string, paleta: { texto: string, cursor?: number, indice: number, confirmar?: string | null }, colunas: number, linhas: number, comDesenvolvimento?: boolean }} props */
export function EcraPaleta({ modo, hora = '', paleta, colunas, linhas, comDesenvolvimento = false }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const achados = filtrarComandos(paleta.texto, { comDesenvolvimento });
    const { argumentos } = lerPesquisa(paleta.texto);
    const aConfirmar = paleta.confirmar ? achados.find(c => c.nome === paleta.confirmar) : null;
    const atual = indiceValido(paleta.indice, achados.length);
    const largo = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS && achados.length > 0; // R217 (U6i): duas colunas; sem resultados não há painel e fica uma só
    const lugares = Math.max(1, linhas - LINHAS_FIXAS - (aConfirmar ? 1 : 0)); // à espera do segundo Enter, o aviso tem uma linha sua
    const inicio = Math.min(Math.max(0, atual - lugares + 1), Math.max(0, achados.length - lugares));
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const linhaDaLista = (chave, selecionada, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Box, realce(selecionada), h(Text, { wrap: 'truncate-end' }, ...filhos)));
    const corpo = [
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'Comandos', largura: interior })),
        linha('pesquisa', h(Text, { color: T.texto }, `/ ${paleta.texto.slice(0, paleta.cursor ?? paleta.texto.length)}▏${paleta.texto.slice(paleta.cursor ?? paleta.texto.length)}`)),
        ...(achados.length
            ? achados.slice(inicio, inicio + lugares).map((c, i) => linhaDaLista(c.nome, inicio + i === atual, h(Text, { color: T.marca }, inicio + i === atual ? '▌' : ' '), h(Text, { color: T.texto, bold: inicio + i === atual }, ` ${c.nome.padEnd(colunaDoNome(achados))}`), h(Text, { color: T.aviso }, c.cuidado ? '⚠ ' : '  '), h(Text, { color: T.secundario }, c.descricao)))
            : [linha('nenhum', h(Text, { color: T.aviso }, 'Nenhum comando com esse texto.'))]),
        ...(aConfirmar ? [linha('cuidado', h(Text, { color: T.aviso, bold: true }, `⚠ ${aConfirmar.cuidado}`))] : []),
        linha('dica', paleta.nota ? h(Text, { color: T.aviso }, `⚠ ${paleta.nota}`) : aConfirmar
            ? h(Text, { color: T.aviso }, `Enter outra vez corre «${linhaDoComando(aConfirmar.nome, argumentos)}» · ↑↓ desiste`)
            : h(Text, { color: T.secundario }, '↑↓ escolhe · Enter corre · depois do nome, os argumentos · Esc fecha'))
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        largo ? h(PaletaEmPaineis, { key: 'corpo', paleta, achados, total: filtrarComandos('', { comDesenvolvimento }).length, atual, argumentos, aConfirmar, colunas, altura: linhas - 3, pesquisa: corpo[1].props.children })
            : h(Corpo, { key: 'corpo', colunas, elementos: corpo }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...[['↑↓', 'escolhe'], ['Enter', aConfirmar ? 'confirma' : 'corre'], ['Esc', 'fechar'], ['Ctrl+C', 'sair']].map(([t, nome], i) => h(Text, { key: t }, i ? '   ' : '', h(LetraDaTecla, { tecla: t }), h(Text, { color: T.secundario }, ` ${nome}`))))));
}
