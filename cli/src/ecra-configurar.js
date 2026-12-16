// Ecrã do `configurar` («CONFIGURAR · SITE REAL»), R221, U7b (D233 a D235). A vista (`EcraConfigurar`) só desenha: recebe a fase (aviso, a correr, fim),
// o texto que o dono escreveu, as linhas do registo e o fim do processo, e não lança nem lê nada (regra 2). O fluxo (`FluxoConfigurar`) trata do «sim»
// escrito, do processo filho (lançado uma só vez, só depois do «sim») e do Esc, pelo mesmo mecanismo do ensaio. O `configurar` entra no site real, mas só lê e só
// escreve `config.proposto.json`, nunca o `config.json` (D235). A tecla que abre este ecrã é a U7c. As linhas do registo vêm do site: já chegam limpas (`limparLinha`).
import { createElement as h, useEffect, useReducer, useRef } from 'react';
import { Box, Text, useInput, usePaste } from 'ink';
import { editarComTecla, colarVisivel } from './campo-texto.js';
import { ASPETO as T } from './aspeto.js';
import { Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra } from './pecas.js';
import { semHora } from './ensaio.js';
import { resumoDoConfigurar } from './configurar.js';
import { fotogramaDosPontos, segmentosDoBrilho, useFotograma, intervaloDeMovimento } from './movimento.js';
import { Tecla, linha, titulo } from './ecra-ensaio.js';
import { Titulo } from './pecas.js';

const MAXIMO_DE_LINHAS = 500;
const PEDIDO_DO_SIM = 'sim';
const LINHAS_FIXAS = 6;
const registoEm = (registo, n, chave = 'registo') => registo.slice(-n).map((l, i) => h(Box, { key: `${chave}${i}`, paddingX: 1 }, h(Text, { color: T.secundario, wrap: 'truncate-end' }, semHora(l))));

function Aviso({ texto, cursor, interior }) {
    return [
        titulo('Configurar · site real', interior),
        linha('a1', T.aviso, 'O configurar entra no InforEstudante a sério, com a tua conta (a do .env). Abre um browser.'),
        linha('a2', T.texto, 'Só lê: percorre a lista e cada UC, com pausas. Não clica em Gravar e não inscreve em nada.'),
        linha('a3', T.secundario, 'Escreve só config.proposto.json (e auth.json) nesta pasta; nunca o config.json. Recusa se o agendador estiver ativo.'),
        h(Box, { key: 'sp-aviso', paddingX: 1 }, h(Text, null, ' ')),
        h(Box, { key: 'pedido', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, h(Text, { color: T.vermelho, bold: true }, 'Escreve sim e carrega em Enter para correr: '), h(Text, { color: T.texto }, `${texto.slice(0, cursor)}▏${texto.slice(cursor)}`)))
    ];
}

function ACorrer({ registo, fotograma, semMovimento, interior, espaco }) {
    const n = semMovimento ? 0 : fotograma;
    const ultima = [...registo].reverse().map(semHora).find(l => l.trim()) ;
    const frase = ultima ? ultima.slice(0, 80) : 'A arrancar o configurar…';
    return [
        titulo('Configurar · a correr', interior),
        h(Box, { key: 'spinner', paddingX: 1 }, h(Text, { wrap: 'truncate-end' },
            h(Text, { color: T.vermelho }, `${fotogramaDosPontos(n)} `),
            ...segmentosDoBrilho(frase, n).map((s, i) => h(Text, { key: i, color: s.brilho ? T.texto : T.dados, bold: s.brilho }, s.texto)))),
        h(Box, { key: 'tr', paddingX: 1 }, h(Titulo, { nome: 'Registo', largura: interior })),
        ...registoEm(registo, Math.max(1, espaco - 2))
    ];
}

function Fim({ fim, registo, interior, espaco }) {
    if (fim?.erro) return [titulo('Configurar', interior), linha('erro', T.vermelho, 'Não consegui arrancar o configurar. Nada foi tocado no site.')];
    if (fim?.sinal) return [titulo('Configurar', interior), linha('sinal', T.vermelho, `O configurar foi parado (${String(fim.sinal).slice(0, 12)}). Nada foi escrito além do que o registo mostra.`)];
    const resumo = resumoDoConfigurar(registo);
    if (resumo.recusa === 'agendador-ativo') return [
        titulo('Configurar recusado', interior),
        linha('recusa', T.aviso, 'O agendador está ativo e o configurar não corre ao mesmo tempo (uma sessão por conta). Pára o agendador e tenta outra vez. Nada foi tocado.')
    ];
    if (fim?.codigo !== 0) return [
        titulo('O configurar falhou', interior),
        linha('codigo', T.vermelho, `O configurar parou com um erro (código ${fim?.codigo}). Vê as últimas linhas abaixo.`),
        ...registoEm(registo, Math.max(1, espaco - 3))
    ];
    if (resumo.ucs === null) return [
        titulo('Configurar', interior),
        linha('sem', T.aviso, 'O configurar terminou sem a proposta: não confirmou que a escreveu. Vê as últimas linhas.'),
        ...registoEm(registo, Math.max(1, espaco - 3))
    ];
    return [
        titulo('Proposta escrita', interior),
        linha('ucs', T.texto, `${resumo.ucs} UC(s) em ${resumo.caminho}`),
        ...resumo.avisos.slice(0, Math.max(1, espaco - 6)).map((a, i) => linha(`av${i}`, T.aviso, `AVISO: ${a}`)),
        linha('passo', T.secundario, 'Substitui cada «PREENCHER» pelas turmas que queres, por ordem de preferência.'),
        linha('nada', T.dados, 'A configuração não foi alterada e nada foi inscrito.')
    ];
}

/**
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, fase: 'aviso' | 'a-correr' | 'fim', bloqueio?: string | null, texto?: string, cursor?: number,
 *   registo?: string[], fim?: { codigo?: number | null, sinal?: string | null, erro?: string } | null, fotograma?: number, semMovimento?: boolean }} props
 */
export function EcraConfigurar({ modo, hora, colunas, linhas, fase, bloqueio = null, texto = '', cursor = texto.length, registo = [], fim = null, fotograma = 0, semMovimento = false }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas, q: false });
    const interior = colunas - 2;
    const espaco = Math.max(1, linhas - LINHAS_FIXAS);
    const teclas = [...(bloqueio ? [['Esc', 'volta']]
        : fase === 'aviso' ? [['Enter', 'corre (só com sim)'], ['Esc', 'volta']]
            : fase === 'a-correr' ? [['Esc', 'cancela e volta']] : [['Esc', 'volta']]), fase === 'a-correr' || fase === 'aviso' ? ['Ctrl+C', 'sair'] : ['q', 'sair']]; // U11b (R308): sem campo nem processo, o `q` sai
    const corpo = bloqueio ? [titulo('Configurar', interior), linha('bloqueio', T.aviso, bloqueio)]
        : fase === 'aviso' ? Aviso({ texto, cursor, interior })
            : fase === 'a-correr' ? ACorrer({ registo, fotograma, semMovimento, interior, espaco })
                : Fim({ fim, registo, interior, espaco });
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Box, { key: 'sp', paddingX: 1 }, h(Text, null, ' ')),
        ...corpo,
        h(Box, { key: 'enche', flexGrow: 1 }),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...teclas.map(([tecla, nome]) => h(Tecla, { key: tecla, tecla, texto: nome })))));
}

/**
 * O ecrã com fluxo: o «sim» escrito, o processo (lançado uma só vez, só depois do «sim»), o spinner e o registo. Como o do ensaio: o estado vive numa
 * referência; o Esc volta e, a correr, pára o processo; desmontar a correr também. Um erro ao lançar mostra só «Não consegui arrancar» (nunca a mensagem).
 * @param {{ modo: string, hora: string, colunas: number, linhas: number, bloqueio?: string | null, lancar: (pedido: { aoLinha: (l: string) => void, aoFim: (f: any) => void }) => { cancelar: () => void }, aoTerminar: () => void, semMovimento?: boolean }} props
 */
export function FluxoConfigurar({ modo, hora, colunas, linhas, bloqueio = null, lancar, aoTerminar, aoSair, semMovimento = false }) {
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
                aoLinha: l => { s.registo.push(l); if (s.registo.length > MAXIMO_DE_LINHAS) s.registo.shift(); agendar(); },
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
    return h(EcraConfigurar, { modo, hora, colunas, linhas, fase, bloqueio, texto, cursor, registo, fim, fotograma, semMovimento });
}
