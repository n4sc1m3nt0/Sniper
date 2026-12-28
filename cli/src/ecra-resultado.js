// R541 (D466): o ecrã «Resultado» («r»): o que ficou em cada UC, porquê, e a semana. Daqui guarda-se o calendário (g) e abre-se a caça às vagas (v).
// A vista só desenha; o fluxo lê ao abrir e trata as teclas.
import { createElement as h, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, pintar, Corpo, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';
import { Tecla } from './ecra-ensaio.js';
import { semanaEmBlocos } from './grelha.js';
import { limparLinha } from './ensaio.js';

const SITUACAO = { inscrito: ['✓', T.sucesso], 'a meio': ['▲', T.aviso], 'por confirmar': ['▲', T.aviso], simulado: ['◇', T.dados], 'sem turma': ['✗', T.vermelho] };
const LINHAS_FIXAS = 8; // cabeçalho (2), branco, título, resumo, branco, aviso e rodapé

/** O que ficou, numa frase, e a cor dela. */
const resumo = r => {
    const total = r.itens.length, ucs = total === 1 ? 'UC' : 'UCs';
    if (r.inscritas === total) return [total === 1 ? 'Tens turma na tua UC.' : `Tens turma nas tuas ${total} UCs.`, T.sucesso];
    if (r.itens.every(i => i.situacao === 'simulado')) return ['Foi uma simulação: nada ficou gravado.', T.dados];
    return [`Tens turma em ${r.inscritas} de ${total} ${ucs}.${r.porCacar ? ` Falta apanhar ${r.porCacar}: a caça às vagas (v) trata disso.` : ''}`, T.aviso];
};

/** @param {{ modo: string, hora: string, colunas: number, linhas: number, resultado: any, aviso?: string | null, janela?: boolean, comCaca?: boolean }} props */
export function EcraResultado({ modo, hora, colunas, linhas, resultado, aviso = null, janela = false, comCaca = true }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const linha = (chave, cor, texto) => h(Box, { key: chave, paddingX: 1 }, h(Text, { color: cor, wrap: 'truncate-end' }, texto));
    let corpo;
    if (resultado.erro) corpo = [linha('erro', T.aviso, resultado.erro)];
    else {
        const lugares = linhas - LINHAS_FIXAS;
        const semana = semanaEmBlocos(resultado.semana, interior - 2, lugares - resultado.itens.length - 2);
        const cabe = semana.length > 0;
        const visiveis = resultado.itens.slice(0, resultado.itens.length > lugares ? lugares - 1 : lugares);
        const [frase, corDaFrase] = resumo(resultado);
        corpo = [
            linha('resumo', corDaFrase, frase),
            linha('sp1', T.texto, ' '),
            ...visiveis.map((i, n) => {
                const [simbolo, cor] = SITUACAO[i.situacao];
                return h(Box, { key: `uc${n}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: cor }, `${simbolo} `), h(Text, { color: T.texto }, limparLinha(i.uc)),
                    h(Text, { color: cor }, `  ${i.turmas.join(' e ') || i.situacao}`), h(Text, { color: T.secundario }, `  ${limparLinha(i.detalhe)}`)));
            }),
            ...(visiveis.length < resultado.itens.length ? [linha('resto', T.secundario, `… mais ${resultado.itens.length - visiveis.length}`)] : []),
            ...(cabe ? [linha('sp2', T.texto, ' '), h(Box, { key: 'semana', paddingX: 1 }, h(Titulo, { nome: 'A tua semana', largura: interior })), ...pintar(semana, 'g')] : [])
        ];
    }
    const cacar = comCaca && !janela && !resultado.erro;
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Corpo, { key: 'corpo', colunas, largo: colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS, elementos: [h(Titulo, { key: 'titulo', nome: 'Resultado' }), ...corpo] }),
        ...(aviso ? [linha('aviso', T.aviso, aviso)] : []),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Tecla, { tecla: 'Esc', texto: 'volta' }),
            ...(cacar ? [h(Tecla, { key: 'v', tecla: 'v', texto: 'caça às vagas' })] : []), ...(resultado.erro ? [] : [h(Tecla, { key: 'g', tecla: 'g', texto: 'guardar o calendário' })]), h(Tecla, { tecla: 'q', texto: 'sair' }))));
}

/** @param {{ ler: () => any, guardar: (r: any) => string, aoTerminar: () => void, aoSair: () => void, aoCacar?: () => void, [outro: string]: any }} props */
export function FluxoResultado({ ler, guardar, aoTerminar, aoSair, aoCacar, ...resto }) {
    const [resultado] = useState(ler);
    const [aviso, definirAviso] = useState(/** @type {string | null} */ (null));
    useInput((tecla, chave) => {
        if (chave.escape) aoTerminar();
        else if (tecla === 'q') aoSair();
        else if (tecla === 'g' && !resultado.erro) definirAviso(guardar(resultado));
        else if (tecla === 'v' && aoCacar && !resultado.erro) { if (resto.janela) definirAviso('Perto da hora H a conta é do agendador. A caça abre depois.'); else aoCacar(); }
    });
    return h(EcraResultado, { ...(/** @type {any} */ (resto)), resultado, aviso, comCaca: Boolean(aoCacar) });
}
