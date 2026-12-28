// Vista do ecrã do ensaio («e»), R169, T5a (D116, D178, D179). Só desenha: recebe a fase (aviso, a correr, fim), o texto que o dono escreveu,
// as linhas do registo e o fim do processo, e não lança nem lê nada (regra 2); o «sim» escrito, o processo filho e o relógio do spinner
// e a tecla `e` no anfitrião são a T5b (R170): `FluxoEnsaio`, no fim deste ficheiro. Substitui o `ecra-ensaio.js` do estilo antigo (que sai na T8).
// As linhas do registo vêm do site: já chegam limpas de escapes e controlos (`limparLinha`, no lançador).
import { createElement as h, useEffect, useReducer, useRef } from 'react';
import { Box, Text, useInput, usePaste } from 'ink';
import { editarComTecla, colarVisivel } from './campo-texto.js';
import { ASPETO as T } from './aspeto.js';
import { Titulo, Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, DIREITA, MIN_COLUNAS, MIN_LINHAS } from './pecas.js';
import { resumoDoEnsaio, ucAEnsaiar, semHora } from './ensaio.js';
import { fotogramaDosPontos, segmentosDoBrilho, useFotograma, intervaloDeMovimento } from './movimento.js';
import { janelaEmTorno } from './ecra-escolher-turmas.js';

const MAXIMO_DE_LINHAS = 500;
const PEDIDO_DO_SIM = 'sim';
const LINHAS_FIXAS = 6; // cabeçalho (2), linha em branco, título, rodapé e uma de folga
const SIMBOLO = { ok: ['✓', T.sucesso], 'ja-inscrito': ['○', T.secundario], falhou: ['✗', T.vermelho] };

export const Tecla = ({ tecla, texto }) => h(Text, null, h(Text, { color: T.marca }, tecla), h(Text, { color: T.secundario }, ` ${texto}   `));
export const linha = (chave, cor, texto) => h(Box, { key: chave, paddingX: 1 }, h(Text, { color: cor, wrap: 'wrap' }, texto));
export const titulo = (nome, interior) => h(Box, { key: 'titulo', paddingX: 1 }, h(Titulo, { nome, largura: interior }));
const registoEm = (registo, n, chave = 'registo') => registo.slice(-n).map((l, i) => h(Box, { key: `${chave}${i}`, paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, semHora(l))));

function Aviso({ texto, cursor = texto.length, interior }) {
    return [
        titulo('Ensaio · site real', interior),
        linha('a1', T.aviso, 'O ensaio entra no InforEstudante com a tua conta, num browser.'),
        linha('a2', T.texto, 'Não clica em Gravar e não inscreve em nada: marca as caixas de «Ver Horário» e repõe-as no fim.'),
        linha('a3', T.secundario, 'Ensaia as tuas turmas e guarda nesta pasta um registo e capturas de ecrã, para veres depois.'),
        h(Box, { key: 'sp-aviso', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, 'Escreve sim e carrega em Enter para correr: '), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)))
    ];
}

function ACorrer({ registo, fotograma, semMovimento, interior, espaco }) {
    const uc = ucAEnsaiar(registo);
    const n = semMovimento ? 0 : fotograma;
    const frase = uc ? `A ensaiar: ${uc}` : 'A arrancar o ensaio…';
    return [
        titulo('Ensaio · a correr', interior),
        h(Box, { key: 'spinner', paddingX: 1 }, h(Text, { wrap: 'truncate-end' },
            h(Text, { color: T.vermelho }, `${fotogramaDosPontos(n)} `),
            ...segmentosDoBrilho(frase, n).map((s, i) => h(Text, { key: i, color: s.brilho ? T.texto : T.dados, bold: s.brilho }, s.texto)))),
        h(Box, { key: 'tr', paddingX: 1 }, h(Titulo, { nome: 'Registo', largura: interior })),
        ...registoEm(registo, Math.max(1, espaco - 2))
    ];
}

function Fim({ fim, registo, interior, espaco }) {
    const { resultados, totais } = resumoDoEnsaio(registo);
    if (fim?.erro) return [titulo('Ensaio', interior), linha('erro', T.vermelho, 'Não foi possível arrancar o ensaio. Nada foi tocado no site.')];
    if (fim?.sinal) return [titulo('Ensaio', interior), linha('sinal', T.vermelho, `O ensaio foi parado (${String(fim.sinal).slice(0, 12)}). Vê o ficheiro teste-fluxo-*.log desta pasta.`)];
    if (fim?.codigo !== 0) return [
        titulo('O ensaio falhou', interior),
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
    if (!totais) return [titulo('Ensaio', interior), linha('sem', T.aviso, 'O ensaio terminou sem o resumo final. Vê o ficheiro teste-fluxo-*.log desta pasta.'), ...lista, ...mais];
    return [
        titulo('Resumo do ensaio', interior), ...lista, ...mais,
        linha('totais', T.texto, `${totais.ensaiadas} de ${totais.total} ensaiadas · ${totais.jaInscritas} já ${totais.jaInscritas === 1 ? 'inscrita' : 'inscritas'} · ${totais.falhas} ${totais.falhas === 1 ? 'falha' : 'falhas'}`),
        ...(totais.falhas ? [linha('falhas', T.aviso, 'Há falhas: vê o ficheiro teste-fluxo-*.log desta pasta e as capturas de ecrã.')] : []),
        linha('nada', T.dados, 'Nada foi inscrito: o ensaio não clica em Gravar.')
    ];
}

/** R215 (U6g): o painel da direita (a 100×30 ou mais), texto fixo: o que o ensaio faz depois do «sim» (aviso) e a legenda dos sinais (resumo com totais). */
function PainelDoEnsaio({ fase }) {
    const aviso = fase === 'aviso';
    const linhas = aviso
        ? [['1 Abre o browser e entra', T.texto], ['2 Marca as caixas e repõe-as', T.texto], ['3 Nunca clica em Gravar', T.dados], ['Esc cancela e fecha o browser.', T.secundario]]
        : [['✓ ensaiada', SIMBOLO.ok[1]], ['○ já inscrita', SIMBOLO['ja-inscrito'][1]], ['✗ falhou', SIMBOLO.falhou[1]]];
    return h(Box, { flexDirection: 'column', width: DIREITA }, h(Titulo, { nome: aviso ? 'Depois do «sim»' : 'Legenda', largura: DIREITA }),
        ...linhas.map(([l, cor], i) => h(Text, { key: `p${i}`, color: cor }, l)));
}

/**
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, fase: 'aviso' | 'a-correr' | 'fim', bloqueio?: string | null, texto?: string,
 *   registo?: string[], fim?: { codigo?: number | null, sinal?: string | null, erro?: string } | null, fotograma?: number, semMovimento?: boolean }} props
 */
export function EcraEnsaio({ modo, hora, colunas, linhas, fase, bloqueio = null, texto = '', cursor = texto.length, registo = [], fim = null, fotograma = 0, semMovimento = false }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const espaco = Math.max(1, linhas - LINHAS_FIXAS);
    const teclas = [...(bloqueio ? [['Esc', 'volta']]
        : fase === 'aviso' ? [['Enter', 'corre (só com sim)'], ['Esc', 'volta']]
            : fase === 'a-correr' ? [['Esc', 'cancela e volta']] : [['Esc', 'volta']]), fase === 'a-correr' || fase === 'aviso' ? ['Ctrl+C', 'sair'] : ['q', 'sair']]; // U11b (R308): sem campo nem processo, o `q` sai // D184 (R178): o `q` escreve no campo, por isso o rodapé diz como sair
    const comTotais = fase === 'fim' && !bloqueio && !fim?.erro && !fim?.sinal && fim?.codigo === 0 && Boolean(resumoDoEnsaio(registo).totais);
    const comPainel = colunas >= MIN_COLUNAS && linhas >= MIN_LINHAS && !bloqueio && (fase === 'aviso' || comTotais); // R215 (U6g): o registo, o erro e o bloqueio precisam da largura toda
    const esq = comPainel ? colunas - DIREITA - 1 : colunas;
    const largura = esq - 2;
    const corpo = bloqueio ? [titulo('Ensaio', interior), linha('bloqueio', T.aviso, bloqueio)]
        : fase === 'aviso' ? Aviso({ texto, cursor, interior: largura })
            : fase === 'a-correr' ? ACorrer({ registo, fotograma, semMovimento, interior, espaco })
                : Fim({ fim, registo, interior: largura, espaco });
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        ...(comPainel ? [h(Box, { key: 'corpo', paddingRight: 1 }, h(Box, { flexDirection: 'column', width: esq }, ...corpo), h(PainelDoEnsaio, { fase }))] : corpo),
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...teclas.map(([tecla, nome]) => h(Tecla, { key: tecla, tecla, texto: nome })))));
}

/**
 * O ecrã com fluxo (R170, T5b): o «sim» escrito, o processo do ensaio (lançado uma só vez, só depois do «sim»), o spinner e o registo.
 * O estado vive numa referência; com o spinner a andar o relógio dele redesenha também o registo, e sem spinner (--no-motion) o registo agenda
 * o seu redesenho ao mesmo ritmo (no máximo 10 por segundo, 1 no dia D). O Esc volta e, a correr, pára o processo; desmontar a correr também.
 * Um erro ao lançar mostra só «Não foi possível arrancar» (nunca a mensagem, que pode trazer caminhos).
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, bloqueio?: string | null, lancar: (pedido: { aoLinha: (l: string) => void, aoFim: (f: any) => void }) => { cancelar: () => void }, aoTerminar: () => void, semMovimento?: boolean }} props
 */
export function FluxoEnsaio({ modo, hora, colunas, linhas, bloqueio = null, lancar, aoTerminar, aoSair, semMovimento = false }) {
    const e = useRef({ fase: 'aviso', texto: '', cursor: 0, registo: [], fim: null, ctrl: null, agendado: null, comRelogio: false });
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const fotograma = useFotograma({ ativo: e.current.fase === 'a-correr' && !semMovimento, intervaloMs: intervaloDeMovimento(modo) });
    e.current.comRelogio = e.current.fase === 'a-correr' && !semMovimento;
    const agendar = () => {
        if (e.current.agendado || e.current.comRelogio) return;
        e.current.agendado = setTimeout(() => { e.current.agendado = null; redesenhar(); }, intervaloDeMovimento(modo));
    };
    useEffect(() => () => {
        clearTimeout(e.current.agendado);
        if (e.current.fase === 'a-correr') e.current.ctrl?.cancelar();
    }, []);
    const iniciar = () => {
        const s = e.current;
        s.fase = 'a-correr';
        try {
            s.ctrl = lancar({
                aoLinha: linha => { s.registo.push(linha); if (s.registo.length > MAXIMO_DE_LINHAS) s.registo.shift(); agendar(); },
                aoFim: fim => { s.fim = fim; s.fase = 'fim'; redesenhar(); }
            });
        } catch { s.fim = { erro: 'nao-arrancou' }; s.fase = 'fim'; }
        redesenhar();
    };
    const aplicar = estado => { e.current.texto = estado.t; e.current.cursor = estado.c; redesenhar(); };
    usePaste(colado => { const s = e.current; if (s.fase === 'aviso' && !bloqueio) aplicar(colarVisivel({ t: s.texto, c: s.cursor }, colado, 20)); }, { isActive: e.current.fase === 'aviso' && !bloqueio });
    useInput((entrada, chave) => {
        const s = e.current;
        if (chave.escape) {
            if (s.fase === 'a-correr') { s.fase = 'fim'; s.ctrl?.cancelar(); } // marca o fim antes, para o cancelamento não se repetir ao desmontar
            aoTerminar();
            return;
        }
        if (entrada === 'q' && (bloqueio || s.fase === 'fim') && aoSair) { aoSair(); return; } // U11b (R308): sem campo nem processo, o `q` sai
        if (s.fase !== 'aviso' || bloqueio) return;
        if (chave.return) { if (s.texto.trim().toLowerCase() === PEDIDO_DO_SIM) iniciar(); return; }
        const novo = editarComTecla({ t: s.texto, c: s.cursor }, entrada, chave, { maximo: 20 });
        if (novo) aplicar(novo);
    });
    const { fase, texto, cursor, registo, fim } = e.current;
    return h(EcraEnsaio, { modo, hora, colunas, linhas, fase, bloqueio, texto, cursor, registo, fim, fotograma, semMovimento });
}
