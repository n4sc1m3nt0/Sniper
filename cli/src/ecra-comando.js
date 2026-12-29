// R558 (D486): o ecrã de um comando da paleta a correr dentro do sniper: o que ele escreve, com ↑↓ para rever, um campo para lhe
// responder e o resultado no fim. O Esc a meio pergunta primeiro: um segundo Esc pára o comando. Sair do sniper também o pára.
import { createElement as h, useEffect, useReducer, useRef } from 'react';
import { Box, Text, usePaste } from 'ink';
import { useAvisoDeSaida, useTeclas } from './saida.js';
import { ASPETO as T } from './aspeto.js';
import { Cabecalho, PequenoDemais, cabeNoMinimo, raizDoEcra, Painel } from './pecas.js';
import { Tecla } from './ecra-ensaio.js';
import { linhaDoComando } from './ecra-paleta.js';
import { editarComTecla, colarVisivel, vazio } from './campo-texto.js';
import { fotogramaDosPontos, useFotograma, intervaloDeMovimento } from './movimento.js';

const MAXIMO_DE_LINHAS = 5000;
const LINHAS_FIXAS = 9; // cabeçalho (2), as bordas da saída (2), a situação e o campo no painel deles (4) e o rodapé
/** Há quanto tempo corre, ou quanto demorou. @param {number} ms */
export const duracao = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; };

/** Parte as linhas compridas na largura do ecrã, para nada se perder. @param {string[]} registo @param {number} largura */
export function quebrarLinhas(registo, largura) {
    const l = Math.max(1, largura);
    return registo.flatMap(t => {
        const letras = [...t];
        if (letras.length <= l) return [t];
        return Array.from({ length: Math.ceil(letras.length / l) }, (_, i) => letras.slice(i * l, (i + 1) * l).join(''));
    });
}

/** Como acabou, numa linha. @param {any} fim @param {boolean} parado */
export function fraseDoFim(fim, parado) {
    if (fim?.erro) return { ok: false, texto: `Não foi possível correr o comando: ${fim.erro}` };
    if (parado) return { ok: false, texto: 'Paraste o comando.' };
    if (fim?.sinal) return { ok: false, texto: `O comando foi parado (${fim.sinal}).` };
    return fim?.codigo === 0 ? { ok: true, texto: 'Terminou.' } : { ok: false, texto: `Terminou com o código ${fim?.codigo}.` };
}

/** @param {any} props */
export function EcraComando({ modo, hora = '', colunas, linhas, comando, registo = [], parcial = '', campo = vazio(), fim = null, aParar = false, perguntaParar = false, recuo = 0, fotograma = 0, ms = null }) {
    if (!cabeNoMinimo({ colunas, linhas })) return h(PequenoDemais, { colunas, linhas });
    const interior = colunas - 2;
    const lugares = Math.max(1, linhas - LINHAS_FIXAS);
    const todas = quebrarLinhas(parcial ? [...registo, parcial] : registo, colunas - 4);
    const acima = Math.min(recuo, Math.max(0, todas.length - lugares));
    const visiveis = todas.slice(Math.max(0, todas.length - lugares - acima), todas.length - acima);
    const linha = (/** @type {string} */ chave, /** @type {any[]} */ ...filhos) => h(Box, { key: chave, paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...filhos));
    const resultado = fim ? fraseDoFim(fim, aParar) : null;
    const abre = fim?.novaVersao;
    const situacao = resultado ? h(Text, { color: resultado.ok ? T.sucesso : T.vermelho, bold: true }, `${resultado.ok ? '✓' : '✗'} ${resultado.texto}`)
        : aParar ? h(Text, { color: T.aviso }, 'A parar o comando…')
            : perguntaParar ? h(Text, { color: T.aviso, bold: true }, '! O comando ainda está a correr. Esc outra vez pára-o; outra tecla continua.')
                : h(Text, { color: T.vermelho }, `${fotogramaDosPontos(fotograma)} `, h(Text, { color: T.secundario }, 'a correr'));
    const teclas = [...(fim ? [...(abre ? [['Enter', 'abre a versão nova']] : []), ['Esc', 'volta']] : [['Esc', 'pára'], ['Enter', 'responde']]), ...(todas.length > lugares ? [['↑↓', acima ? `ver o registo (mais ${acima} abaixo)` : 'ver o registo']] : []), ['Ctrl+C', fim ? 'sair' : 'pára e sai']];
    return h(Box, raizDoEcra({ colunas, linhas }),
        ...Cabecalho({ estado: { modo, hora }, interior }),
        h(Painel, { key: 'saida', nome: linhaDoComando(comando.nome, comando.argumentos), nota: ms === null ? '' : fim ? duracao(ms) : `há ${duracao(ms)}`, largura: colunas, altura: linhas - 7, folga: 0, tom: !resultado ? T.dados : resultado.ok ? undefined : T.vermelho },
            ...visiveis.map((l, i) => linha(`l${i}`, h(Text, { color: T.texto }, l || ' ')))),
        h(Painel, { key: 'resposta', nome: fim ? 'Resultado' : 'Resposta', largura: colunas, altura: 4, folga: 0 },
            linha('situacao', situacao),
            linha('campo', fim ? h(Text, { color: T.secundario }, abre ? 'A versão nova está instalada. Enter abre-a; Esc fica nesta.' : ' ')
                : h(Text, null, h(Text, { color: T.marca }, '› '), h(Text, { color: T.texto }, `${campo.t.slice(0, campo.c)}▏${campo.t.slice(campo.c)}`)))),
        h(Box, { key: 'rodape', paddingX: 1 }, h(Text, { wrap: 'truncate-end' }, ...teclas.map(([tecla, texto]) => h(Tecla, { key: tecla, tecla, texto })))));
}

/**
 * O ecrã com o processo. Lança-o uma vez ao abrir; ao fechar (ou ao sair do sniper) pára-o, se ainda corre.
 * @param {{ comando: { nome: string, argumentos: string[] }, lancar: (pedido: any, ouvintes: any) => { responder: (t: string) => void, parar: () => void }, aoTerminar: () => void, aoAbrirVersao?: (pasta: string) => void, semMovimento?: boolean, [outro: string]: any }} props
 */
export function FluxoComando({ comando, lancar, aoTerminar, aoAbrirVersao = () => {}, semMovimento = false, rodaRef = null, ...resto }) {
    const { modo, colunas, linhas } = /** @type {any} */ (resto);
    const e = useRef(/** @type {any} */ ({ registo: [], parcial: '', campo: vazio(), fim: null, aParar: false, perguntaParar: false, recuo: 0, ctrl: null, agendado: null, inicio: Date.now(), ms: 0 }));
    const [, redesenhar] = useReducer(n => n + 1, 0);
    const s = e.current;
    const comRelogio = !s.fim && !semMovimento;
    const fotograma = useFotograma({ ativo: comRelogio, intervaloMs: intervaloDeMovimento(modo) });
    const agendar = () => { s.agendado ??= setTimeout(() => { s.agendado = null; redesenhar(); }, 50); }; // muitas linhas seguidas dão um só desenho
    useEffect(() => {
        try {
            s.ctrl = lancar(comando, {
                aoLinha: (/** @type {string} */ l) => {
                    s.registo.push(l);
                    if (s.registo.length > MAXIMO_DE_LINHAS) s.registo.shift();
                    if (s.recuo) s.recuo += quebrarLinhas([l], colunas - 4).length; // quem está a rever fica no mesmo sítio
                    agendar();
                },
                aoParcial: (/** @type {string} */ t) => { if (t !== s.parcial) { s.parcial = t; agendar(); } },
                aoFim: (/** @type {any} */ fim) => { s.fim = fim; s.ms = Date.now() - s.inicio; s.perguntaParar = false; agendar(); }
            });
        } catch (erro) { s.fim = { erro: /** @type {Error} */ (erro).message }; redesenhar(); }
        return () => { clearTimeout(s.agendado); if (!s.fim) s.ctrl?.parar(); };
    }, []); // um processo por abertura
    usePaste(colado => { if (!s.fim) { s.campo = colarVisivel(s.campo, colado); redesenhar(); } });
    const lugares = Math.max(1, linhas - LINHAS_FIXAS);
    const subir = (/** @type {number} */ passo) => {
        const maximo = Math.max(0, quebrarLinhas(s.parcial ? [...s.registo, s.parcial] : s.registo, colunas - 4).length - lugares);
        s.recuo = Math.min(maximo, Math.max(0, Math.min(s.recuo, maximo) + passo));
    };
    useEffect(() => { // R562 (D490): a roda sobe e desce na saída, três linhas de cada vez
        if (!rodaRef) return undefined;
        rodaRef.current = (/** @type {number} */ passo) => { subir(-3 * passo); redesenhar(); };
        return () => { rodaRef.current = null; };
    });
    useAvisoDeSaida(() => (!s.fim ? 'o comando pára' : null));
    useTeclas((entrada, chave) => {
        if (chave.escape) {
            if (s.fim) { aoTerminar(); return; }
            if (s.perguntaParar) { s.perguntaParar = false; s.aParar = true; s.ctrl?.parar(); } else if (!s.aParar) s.perguntaParar = true;
            redesenhar();
            return;
        }
        s.perguntaParar = false;
        const passo = chave.upArrow ? 1 : chave.downArrow ? -1 : chave.pageUp ? lugares : chave.pageDown ? -lugares : 0;
        if (passo) subir(passo);
        else if (s.fim) {
            if (chave.return && s.fim.novaVersao) { aoAbrirVersao(s.fim.novaVersao); return; }
        } else if (chave.return) {
            s.registo.push(`${s.parcial ? `${s.parcial} ` : ''}› ${s.campo.t}`);
            s.ctrl?.responder(s.campo.t);
            s.campo = vazio();
            s.recuo = 0;
        } else s.campo = editarComTecla(s.campo, entrada, chave) ?? s.campo;
        redesenhar();
    });
    return h(EcraComando, { .../** @type {any} */ (resto), comando, registo: s.registo, parcial: s.parcial, campo: s.campo, fim: s.fim, aParar: s.aParar, perguntaParar: s.perguntaParar, recuo: s.recuo, fotograma, ms: s.fim ? s.ms : Date.now() - s.inicio });
}
