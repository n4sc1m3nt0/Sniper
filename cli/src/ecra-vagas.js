// R541 (D465): o ecrã da caça às vagas (v, no Resultado). Escolhe-se entre só avisar e inscrever; inscrever pede o «sim» escrito, como tudo o que
// grava. O ecrã não corre nada: devolve o comando, e a app corre-o no ecrã do comando, como os da paleta (D486).
import { createElement as h, useReducer } from 'react';
import { Box, Text, useInput } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, realce, comIA } from './pecas.js';
import { Tecla, linha } from './ecra-ensaio.js';
import { editarComTecla, vazio } from './campo-texto.js';

export const OPCOES_DA_CACA = Object.freeze([
    { nome: 'Só avisar', texto: 'recebes um aviso quando abrir uma vaga; inscreves-te tu', argumentos: [] },
    { nome: 'Inscrever-me', texto: 'apanha a vaga nas UCs onde não tens turma; nas outras só avisa', argumentos: ['--inscrever'] }
]);
export const CACA_INICIAL = Object.freeze({ indice: 0, fase: 'escolher', campo: vazio(), recusado: false, correr: null });

/** Puro. Com `correr` preenchido, quem abriu o ecrã corre o comando. @param {any} e @param {{ tecla: string, chave: any }} t */
export function reduzirCaca(e, { tecla, chave }) {
    if (e.fase === 'escolher') {
        if (chave.upArrow || chave.downArrow) return { ...e, indice: Math.min(OPCOES_DA_CACA.length - 1, Math.max(0, e.indice + (chave.upArrow ? -1 : 1))) };
        if (!chave.return) return e;
        const { argumentos } = OPCOES_DA_CACA[e.indice];
        return argumentos.length ? { ...e, fase: 'pedir', campo: vazio(), recusado: false } : { ...e, correr: { nome: 'caca', argumentos: [] } };
    }
    if (chave.return) {
        if (e.campo.t.trim().toLowerCase() !== 'sim') return { ...e, campo: vazio(), recusado: true };
        return { ...e, correr: { nome: 'caca', argumentos: [...OPCOES_DA_CACA[e.indice].argumentos] } };
    }
    const campo = editarComTecla(e.campo, tecla, chave, { maximo: 10 });
    return campo ? { ...e, campo, recusado: false } : e;
}

/** @param {{ modo: string, hora: string, colunas: number, linhas: number, caca: any }} props */
export function EcraVagas({ modo, hora, colunas, linhas, caca }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas, q: false });
    const interior = colunas - 2;
    const branco = chave => linha(chave, T.texto, ' ');
    const real = modo === 'gravacao';
    const corpo = caca.fase === 'escolher' ? [
        linha('i1', T.texto, 'Quem desiste de uma turma deixa uma vaga. O sniper vê as tuas UCs de minuto a minuto, durante 7 dias.'),
        branco('sp1'),
        ...OPCOES_DA_CACA.map((o, i) => h(Box, { key: o.nome, paddingX: 1 }, h(Box, realce(i === caca.indice), h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.marca }, i === caca.indice ? '▌ ' : '  '), h(Text, { color: T.texto, bold: i === caca.indice }, o.nome.padEnd(14)), h(Text, { color: T.secundario }, o.texto))))),
        branco('sp2'),
        linha('i2', T.secundario, 'Corre aqui dentro: deixa o sniper aberto e o computador ligado. Esc duas vezes pára a caça.')
    ] : [
        h(Box, { key: 'p1', paddingX: 1 }, h(Text, { color: real ? T.vermelho : T.dados, wrap: 'wrap' }, ...comIA(real ? 'GRAVAÇÃO REAL: quando abrir uma vaga, o sniper inscreve-te na tua conta sem voltar a perguntar.' : 'SIMULAÇÃO: o sniper diz-te o que faria, mas não grava nada. Quem arma a gravação real é o iA (i).'))),
        linha('p2', T.texto, 'Só nas UCs onde não tens turma, e só nas turmas que escolheste, por essa ordem. Nunca troca uma turma que já tens.'),
        branco('sp1'),
        h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.aviso, bold: true }, 'Escreve sim e carrega em Enter para começar: '), h(Text, { color: T.texto }, `${caca.campo.t.slice(0, caca.campo.c)}▏${caca.campo.t.slice(caca.campo.c)}`))),
        ...(caca.recusado ? [linha('recusado', T.secundario, 'Não comecei: faltou o «sim».')] : [])
    ];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        branco('sp'),
        h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome: 'Caça às vagas', largura: interior })),
        ...corpo,
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Tecla, { tecla: 'Esc', texto: 'volta' }), h(Tecla, { tecla: 'Enter', texto: caca.fase === 'escolher' ? 'escolhe' : 'confirma' }), h(Tecla, { tecla: 'Ctrl+C', texto: 'sai' }))));
}

/** @param {{ aoTerminar: () => void, aoCorrer: (pedido: { nome: string, argumentos: string[] }) => void, [outro: string]: any }} props */
export function FluxoVagas({ aoTerminar, aoCorrer, ...resto }) {
    const [caca, enviar] = useReducer(reduzirCaca, CACA_INICIAL);
    useInput((tecla, chave) => {
        if (chave.escape) { aoTerminar(); return; }
        const seguinte = reduzirCaca(caca, { tecla, chave });
        if (seguinte.correr) aoCorrer(seguinte.correr); else enviar({ tecla, chave });
    });
    return h(EcraVagas, { ...(/** @type {any} */ (resto)), caca });
}
