// Ecrã de Configurações («c») na linguagem tática, R181 (N5; D184, D187 a D189). Quatro linhas: as credenciais e a automação abrem o ecrã que já existe
// (o `aoAbrir` é do anfitrião, que volta aqui com o Esc); o modo e a hora H só se mostram, porque não há ecrã que os mude e passar a gravação real
// é um ato do dono (regra 2). A vista não lê nem grava nada; o `FluxoConfiguracoesTatico` só guarda o cursor.
import { createElement as h, useState, useEffect } from 'react';
import { Box, Text, useInput } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica, realce } from './pecas-taticas.js';
import { Rodape, branco, secao } from './ecra-tatico-arranque.js';

export const LINHAS_DAS_CONFIGURACOES = Object.freeze(['credenciais', 'modo', 'horaH', 'automacao']);
const NOMES = { credenciais: 'Credenciais', modo: 'Modo', horaH: 'Hora H', automacao: 'Automação' };
const marca = ok => h(Text, { color: ok ? T.sucesso : T.aviso }, ok ? '✓' : '✗');

/** O que cada linha mostra; `null` em `credenciais` ou `false` em `comAutomacao` dizem «indisponível» em vez de prometer. */
function conteudo(chave, { modo, horaH, credenciais, comAutomacao }) {
    const so = h(Text, { color: T.secundario }, '  só leitura');
    if (chave === 'credenciais') return credenciais
        ? [h(Text, { color: T.texto, key: 'c' }, 'utilizador ', marca(credenciais.utilizador), ' · palavra-passe ', marca(credenciais.palavraPasse))]
        : [h(Text, { color: T.secundario, key: 'c' }, 'indisponível')];
    if (chave === 'modo') return [h(Text, { color: modo === 'gravacao' ? T.vermelho : T.dados, key: 'm' }, modo === 'gravacao' ? 'gravação real' : 'simulação'), so];
    if (chave === 'horaH') return [h(Text, { color: horaH && horaH !== '--:--' ? T.texto : T.secundario, key: 'h' }, horaH && horaH !== '--:--' ? horaH : 'sem dados'), so];
    return [h(Text, { color: comAutomacao ? T.texto : T.secundario, key: 'a' }, comAutomacao ? 'plano e estado do agente' : 'indisponível')];
}

/**
 * @param {{ modo: string, hora?: string, horaH?: string, credenciais: { utilizador: boolean, palavraPasse: boolean } | null, comAutomacao?: boolean, cursor?: number, colunas: number, linhas: number }} props
 */
export function EcraConfiguracoesTatico({ modo, hora = '', horaH = '', credenciais, comAutomacao = false, cursor = 0, colunas, linhas }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        branco('sp'),
        secao('titulo', 'CONFIGURAÇÕES', interior),
        ...LINHAS_DAS_CONFIGURACOES.map((chave, i) => h(Box, { key: chave, paddingX: 1 }, h(Box, realce(i === cursor), h(Text, { wrap: 'truncate-end' },
            h(Text, { color: i === cursor ? T.marca : T.secundario }, i === cursor ? '❯ ' : '  '),
            h(Text, { bold: i === cursor, color: T.texto }, NOMES[chave].padEnd(12)), ...conteudo(chave, { modo, horaH, credenciais, comAutomacao }))))),
        branco('sp2'),
        h(Box, { key: 'nota', paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'wrap' }, 'O modo e a hora H mudam-se à mão: DRY_RUN no .env; o dia e a hora no config.json.')),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Rodape, { key: 'rodape', teclas: [['↑↓', 'move'], ['Enter', 'abre'], ['Esc', 'volta'], ['q', 'sair']] }));
}

/**
 * O cursor vive aqui (começa em `cursorInicial` e `aoMover` diz ao anfitrião onde está, para o repor ao voltar, R182); Enter chama `aoAbrir('credenciais' | 'automacao')` só nas linhas que existem, e nunca no modo nem na hora H. O Esc e o `q` são do anfitrião.
 * @param {{ aoAbrir: (qual: 'credenciais' | 'automacao') => void, cursorInicial?: number, aoMover?: (cursor: number) => void } & Parameters<typeof EcraConfiguracoesTatico>[0]} props
 */
export function FluxoConfiguracoesTatico({ aoAbrir, cursorInicial = 0, aoMover, ...resto }) {
    const [cursor, definirCursor] = useState(cursorInicial);
    useEffect(() => { aoMover?.(cursor); }, [cursor]); // R182: o anfitrião guarda a linha, porque este ecrã desmonta-se quando se abre outro por cima e, ao voltar, o cursor recomeçava na primeira
    const abrem = { credenciais: Boolean(resto.credenciais), automacao: Boolean(resto.comAutomacao) };
    useInput((_entrada, chave) => {
        if (chave.upArrow) definirCursor(c => Math.max(0, c - 1));
        else if (chave.downArrow) definirCursor(c => Math.min(LINHAS_DAS_CONFIGURACOES.length - 1, c + 1));
        else if (chave.return) { const qual = LINHAS_DAS_CONFIGURACOES[cursor]; if (abrem[qual]) aoAbrir(/** @type {'credenciais' | 'automacao'} */ (qual)); }
    });
    return h(EcraConfiguracoesTatico, { ...resto, cursor });
}
