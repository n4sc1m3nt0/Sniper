// Ajuda («?») na linguagem tática (R162, T1; D178, D179). Substitui o painel «Porquê isto?» do estilo antigo (`textoDaAjuda`, em `ecra-estado.js`).
// Só descreve o que o ecrã tático faz hoje: as teclas vêm de `TECLAS_VIVAS` (a mesma lista do rodapé), por isso a ajuda
// nunca promete uma tecla cujo ecrã ainda não foi migrado. Os significados são os do núcleo (D132 a D137, D164, D172).
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica, RodapeDeLeitura } from './pecas-taticas.js';

const ESTADOS = [
    ['✓', 'assegurado', T.sucesso, 'inscrição confirmada pelo bot'],
    ['▲', 'incerto', T.aviso, 'gravação sem confirmação: confirma à mão no InforEstudante'],
    ['✗', 'falhado', T.vermelho, 'o motivo vem na linha do alvo'],
    ['◇', 'simulado', T.dados, 'ensaiado, nada foi gravado'],
    ['○', 'em mira', T.secundario, 'ainda por inscrever']
];

const TECLAS = {
    '↑↓': 'escolhe o alvo; no estado o Enter abre o detalhe dele',
    '?': 'ajuda',
    d: 'detalhes',
    ':': 'comandos',
    e: 'ensaio',
    t: 'turmas',
    a: 'automação',
    c: 'configurações',
    q: 'sair (o bot continua)'
};

/** A frase do modo, honesta (D90): a simulação nunca grava; a gravação real grava na conta do dono. */
export function textoDaAjudaTatica(modo) {
    return modo === 'gravacao'
        ? 'Em GRAVAÇÃO REAL as inscrições ficam gravadas na tua conta.'
        : 'Em SIMULAÇÃO nada é gravado.';
}

/** @param {{ modo: string, hora?: string, colunas: number, linhas: number, teclas?: Set<string>, janela?: boolean }} props */
export function EcraAjudaTatica({ modo, hora = '', colunas, linhas, teclas = new Set(['?', 'd', ':', 'q', '↑↓']), janela = false }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const linha = (chave, ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp1', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'ajuda', paddingX: 1 }, h(Titulo, { nome: 'AJUDA', largura: interior })),
        linha('modo', h(Text, { color: T.texto }, textoDaAjudaTatica(modo))),
        h(Box, { key: 'sp2', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'alvos', paddingX: 1 }, h(Titulo, { nome: 'ALVOS', largura: interior })),
        ...ESTADOS.map(([simbolo, nome, cor, sentido]) => linha(nome, h(Text, { color: cor }, `${simbolo} ${nome.padEnd(11)}`), h(Text, { color: T.secundario }, sentido))),
        h(Box, { key: 'sp3', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'horaH', paddingX: 1 }, h(Titulo, { nome: 'HORA H E PRONTIDÃO', largura: interior })),
        linha('pontos', h(Text, { color: T.texto }, 'T-60, T-10 e T-2: '), h(Text, { color: T.secundario }, 'minutos antes da hora H, quando o bot verifica o que precisa.')),
        linha('prontidao', h(Text, { color: T.sucesso }, '✓ '), h(Text, { color: T.secundario }, 'verificado   '), h(Text, { color: T.vermelho }, '✗ '), h(Text, { color: T.secundario }, 'falhou   '), h(Text, { color: T.secundario }, '· sem dados (o bot ainda não verificou; nunca conta como certo)')),
        h(Box, { key: 'sp4', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'teclas', paddingX: 1 }, h(Titulo, { nome: 'TECLAS', largura: interior })),
        ...Object.entries(TECLAS).filter(([t]) => teclas.has(t)).map(([t, nome]) => linha(`t${t}`, h(Text, { color: T.texto }, t.padEnd(4)), h(Text, { color: T.secundario }, nome))),
        linha('esc', h(Text, { color: T.texto }, 'Esc '), h(Text, { color: T.secundario }, 'fecha a ajuda')),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(RodapeDeLeitura, { vivas: teclas, janela, atual: '?' })));
}
