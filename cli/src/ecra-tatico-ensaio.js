// Vista tática do ecrã do ensaio («e»), R169, T5a (D116, D178, D179). Só desenha: recebe a fase (aviso, a correr, fim), o texto que o dono escreveu,
// as linhas do registo e o fim do processo, e não lança nem lê nada (regra 2); o «sim» escrito, o processo filho e o relógio do spinner
// e a tecla `e` no anfitrião são a T5b. Substitui, quando a T5b chegar, o `ecra-ensaio.js` do estilo antigo.
// As linhas do registo vêm do site: já chegam limpas de escapes e controlos (`limparLinha`, no lançador).
import { createElement as h } from 'react';
import { Box, Text } from 'ink';
import { TATICO as T } from './tema-tatico.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizTatica } from './pecas-taticas.js';
import { resumoDoEnsaio, ucAEnsaiar, semHora } from './ensaio.js';
import { fotogramaDosPontos, segmentosDoBrilho } from './movimento.js';
import { janelaEmTorno } from './ecra-tatico-turmas.js';

const LINHAS_FIXAS = 6; // cabeçalho (2), linha em branco, título, rodapé e uma de folga
const SIMBOLO = { ok: ['✓', T.sucesso], 'ja-inscrito': ['○', T.secundario], falhou: ['✗', T.vermelho] };

const Tecla = ({ tecla, texto }) => h(Text, null, h(Text, { color: T.texto }, tecla), h(Text, { color: T.secundario }, ` ${texto}   `));
const linha = (chave, cor, texto) => h(Box, { key: chave, paddingX: 1 }, h(Text, { color: cor, wrap: 'wrap' }, texto));
const titulo = (nome, interior) => h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome, largura: interior }));
const registoEm = (registo, n, chave = 'registo') => registo.slice(-n).map((l, i) => h(Box, { key: `${chave}${i}`, paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, semHora(l))));

function Aviso({ texto, interior }) {
    return [
        titulo('ENSAIO · SITE REAL', interior),
        linha('a1', T.aviso, 'Este ensaio entra no InforEstudante a sério, com a tua conta (a do .env). Abre um browser.'),
        linha('a2', T.texto, 'Não clica em Gravar e não inscreve em nada: marca checkboxes de «Ver Horário» e restaura-as no fim.'),
        linha('a3', T.secundario, 'Escreve auth.json, um ficheiro teste-fluxo-….log e capturas de ecrã nesta pasta, e lê o config.json (que esta CLI não lê).'),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, 'Escreve sim e carrega em Enter para correr: '), h(Text, { color: T.texto }, `${texto}▏`)))
    ];
}

function ACorrer({ registo, fotograma, semMovimento, interior, espaco }) {
    const uc = ucAEnsaiar(registo);
    const n = semMovimento ? 0 : fotograma;
    const frase = uc ? `A ensaiar: ${uc}` : 'A arrancar o ensaio…';
    return [
        titulo('ENSAIO · A CORRER', interior),
        h(Box, { key: 'spinner', paddingX: 1 }, h(Text, { wrap: 'truncate-end' },
            h(Text, { color: T.vermelho }, `${fotogramaDosPontos(n)} `),
            ...segmentosDoBrilho(frase, n).map((s, i) => h(Text, { key: i, color: s.brilho ? T.texto : T.dados, bold: s.brilho }, s.texto)))),
        h(Box, { key: 'tr', paddingX: 1 }, h(Titulo, { nome: 'REGISTO', largura: interior })),
        ...registoEm(registo, Math.max(1, espaco - 2))
    ];
}

function Fim({ fim, registo, interior, espaco }) {
    const { resultados, totais } = resumoDoEnsaio(registo);
    if (fim?.erro) return [titulo('ENSAIO', interior), linha('erro', T.vermelho, 'Não consegui arrancar o ensaio. Nada foi tocado no site.')];
    if (fim?.sinal) return [titulo('ENSAIO', interior), linha('sinal', T.vermelho, `O ensaio foi parado (${String(fim.sinal).slice(0, 12)}). Vê o ficheiro teste-fluxo-*.log desta pasta.`)];
    if (fim?.codigo !== 0) return [
        titulo('O ENSAIO FALHOU', interior),
        linha('codigo', T.vermelho, `O ensaio parou com um erro (código ${fim?.codigo}). Vê as últimas linhas e o ficheiro teste-fluxo-*.log desta pasta.`),
        ...registoEm(registo, Math.max(1, espaco - 3))
    ];
    const { inicio, fim: ate, abaixo } = janelaEmTorno(resultados.length, 0, Math.max(1, espaco - (totais ? 6 : 4)));
    const lista = resultados.slice(inicio, ate).map((r, i) => {
        const [simbolo, cor] = SIMBOLO[r.estado];
        return h(Box, { key: `r${inicio + i}`, paddingX: 1 }, h(Text, { wrap: 'truncate-end', color: T.texto },
            h(Text, { color: cor }, `${simbolo} `), r.uc, r.motivo ? h(Text, { color: T.secundario }, `  ${r.motivo}`) : null));
    });
    const mais = abaixo ? [h(Box, { key: 'mais', paddingX: 1 }, h(Text, { color: T.secundario }, `  … +${abaixo} abaixo`))] : [];
    if (!totais) return [titulo('ENSAIO', interior), linha('sem', T.aviso, 'O ensaio terminou sem o resumo final. Vê o ficheiro teste-fluxo-*.log desta pasta.'), ...lista, ...mais];
    return [
        titulo('RESUMO DO ENSAIO', interior), ...lista, ...mais,
        linha('totais', T.texto, `${totais.ensaiadas} de ${totais.total} ensaiadas · ${totais.jaInscritas} já inscrita(s) · ${totais.falhas} falha(s)`),
        ...(totais.falhas ? [linha('falhas', T.aviso, 'Há falhas: vê o ficheiro teste-fluxo-*.log desta pasta e as capturas de ecrã.')] : []),
        linha('nada', T.dados, 'Nada foi inscrito: o ensaio não clica em Gravar.')
    ];
}

/**
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, fase: 'aviso' | 'a-correr' | 'fim', bloqueio?: string | null, texto?: string,
 *   registo?: string[], fim?: { codigo?: number | null, sinal?: string | null, erro?: string } | null, fotograma?: number, semMovimento?: boolean }} props
 */
export function EcraEnsaioTatico({ modo, hora, colunas, linhas, fase, bloqueio = null, texto = '', registo = [], fim = null, fotograma = 0, semMovimento = false }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const espaco = Math.max(1, linhas - LINHAS_FIXAS);
    const teclas = bloqueio ? [['Esc', 'volta']]
        : fase === 'aviso' ? [['Enter', 'corre (só com sim)'], ['Esc', 'volta']]
            : fase === 'a-correr' ? [['Esc', 'cancela e volta']] : [['Esc', 'volta']];
    const corpo = bloqueio ? [titulo('ENSAIO', interior), linha('bloqueio', T.aviso, bloqueio)]
        : fase === 'aviso' ? Aviso({ texto, interior })
            : fase === 'a-correr' ? ACorrer({ registo, fotograma, semMovimento, interior, espaco })
                : Fim({ fim, registo, interior, espaco });
    return h(Box, raizTatica({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        ...corpo,
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...teclas.map(([tecla, nome]) => h(Tecla, { key: tecla, tecla, texto: nome })))));
}
