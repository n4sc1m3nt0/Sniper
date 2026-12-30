// R573 (D507): numa janela grande, um ecrã aberto por cima do principal só ocupa as linhas de que precisa, em baixo. As outras continuam a mostrar os painéis ao vivo: a contagem,
// a ligação e as cadeiras nunca saem da vista, e nenhum ecrã deixa meia janela vazia. Sem números nos títulos, porque as teclas são as do ecrã aberto.
import { createElement as h, useLayoutEffect, useRef, useState } from 'react';
import { Box, measureElement } from 'ink';
import { MIN_COLUNAS, FaixaContext, definirGaveta } from './pecas.js';
import { useAnimacao } from './animacoes.js';
import { Paineis, disporPaineis, pedidoDosPaineis } from './paineis.js';

const JANELA_GRANDE = 46, FAIXA_MINIMA = 12, ECRA_NO_MAXIMO = 34;
const DUAS_FILAS = 21, TRES_FILAS = 30;
const SEM_FAIXA = new Set([null, 'boas-vindas', 'arranque']);
/** Um ecrã que cresce linha a linha (um registo) ganha linhas às oito, para os painéis não mudarem de altura a cada uma. */
const AOS_POUCOS = 8;

/** As linhas que o ecrã aberto pode ocupar, no máximo; `null` quando fica com a janela toda. @param {{ ecra: string | null, estado: any, colunas: number, linhas: number }} p */
export function maximoDoEcra({ ecra, estado, colunas, linhas }) {
    if (SEM_FAIXA.has(ecra) || colunas < MIN_COLUNAS || linhas < JANELA_GRANDE || !estado?.alvos?.length || !estado.painel) return null;
    return Math.min(linhas - FAIXA_MINIMA, Math.max(ECRA_NO_MAXIMO, Math.floor(linhas * 0.6)));
}

/** A altura seguinte do ecrã aberto: a de que precisa, sem saltos quando só cresce ou encolhe um pouco. @param {number | null} agora @param {number} precisa @param {number} maximo */
export function alturaSeguinte(agora, precisa, maximo) {
    if (agora === null || precisa > agora + 2 || precisa < agora - AOS_POUCOS) return Math.min(precisa, maximo);
    return precisa > agora ? Math.min(agora + AOS_POUCOS, maximo) : agora;
}

/** Os painéis da faixa: os do ecrã principal que cabem nesta altura, menos os controlos (as teclas deles não valem aqui). */
export function filasDaFaixa({ estado, colunas, altura, comConsola = false }) {
    const pedido = { colunas, ...pedidoDosPaineis(estado) };
    if (altura < DUAS_FILAS) return disporPaineis({ ...pedido, altura: altura + 12, compacto: true }).slice(0, 1).map(f => f.map(p => ({ ...p, altura })));
    const filas = disporPaineis({ ...pedido, altura, compacto: altura < TRES_FILAS }), tem = n => filas.flat().some(p => p.n === n), troca = [...(comConsola ? [8] : []), 10, 9].find(n => !tem(n));
    return filas.map(f => {
        const i = f.findIndex(p => p.n === 7);
        if (i < 0) return f;
        if (troca || f.length === 1) return f.map(p => (p.n === 7 ? { ...p, n: troca ?? 10 } : p));
        const vizinho = i ? i - 1 : 1; // sem outro painel para o lugar, o do lado fica com a largura
        return f.map((p, k) => (k === vizinho ? { ...p, largura: p.largura + f[i].largura } : p)).filter(p => p.n !== 7);
    });
}

function FaixaAoVivo({ estado: recebido, consola, colunas, altura, semMovimento }) {
    const animacao = useAnimacao(recebido, !semMovimento), estado = { ...recebido, animacao };
    const refs = useRef({ alvos: { current: null }, controlos: { current: null }, paineis: new Map() });
    return h(Box, { flexDirection: 'column', height: altura, flexShrink: 0 }, h(Paineis, { filas: filasDaFaixa({ estado, colunas, altura, comConsola: Boolean(consola) }), refs: refs.current, estado, consola, semMovimento, semNumeros: true }));
}

/** O ecrã aberto e, numa janela grande, os painéis ao vivo com as linhas que ele não usa. `desenhar` recebe o tamanho que o ecrã pode ocupar. */
export function ComFaixa({ ecra, estado, consola, colunas, linhas, semMovimento = true, desenhar }) {
    const maximo = maximoDoEcra({ ecra, estado, colunas, linhas }), no = useRef(null);
    const [medida, definirMedida] = useState(/** @type {{ ecra: any, altura: number | null }} */ ({ ecra, altura: null }));
    const altura = medida.ecra === ecra ? medida.altura : null, daFaixa = maximo === null ? 0 : linhas - Math.min(maximo, altura ?? 24);
    definirGaveta(maximo);
    useLayoutEffect(() => {
        if (maximo === null || !no.current) return;
        const seguinte = alturaSeguinte(altura, measureElement(no.current).height - daFaixa, maximo);
        if (seguinte !== altura) definirMedida({ ecra, altura: seguinte });
    });
    useLayoutEffect(() => () => definirGaveta(null), []);
    if (maximo === null) return desenhar({ colunas, linhas });
    return h(FaixaContext.Provider, { value: h(FaixaAoVivo, { estado, consola, colunas, altura: daFaixa, semMovimento }) }, h(Box, { flexDirection: 'column', height: linhas, width: colunas, overflow: 'hidden' },
        h(Box, { ref: no, flexDirection: 'column', flexShrink: 0 }, desenhar({ colunas, linhas: maximo }))));
}
