// R594 (D534): a disposição de um painel ampliado. Em vez do mesmo painel em grande, mostra secções com tudo o que se sabe do assunto, em uma, duas ou três colunas conforme a largura.
// As secções elásticas (o relógio, os gráficos, as listas) ficam com as linhas que sobram; quando não cabem todas, o painel percorre-se com ↑↓ e nada se aperta nem se corta.
import { createElement as h } from 'react';
import { Box } from 'ink';
import { ASPETO as T } from './aspeto.js';
import { caber, comprimento, linha, t } from './escrita.js';
import { quebrarEmLinhas } from './pecas.js';

/**
 * Uma secção, já para uma largura. `blocos`: grupos de linhas, que se afastam uns dos outros quando sobra altura. Ou `desenhar(altura)`, elástica entre `minimo` e `ideal`; com `rolo`, o número
 * de linhas que tem ao todo, é ela que se percorre e não o painel.
 * @typedef {{ titulo?: string, nota?: string, cor?: string, blocos?: any[][], minimo?: number, ideal?: number, rolo?: number, alturas?: number[], folga?: number, desenhar?: (altura: number, desloca: number) => any[] }} Seccao
 * @typedef {(largura: number) => Seccao | null} PorLargura
 * @typedef {{ topo?: PorLargura, colunas: PorLargura[][], pesos?: number[], emDuas?: number[][], iguais?: boolean, plano?: { nota?: string, topo: PorLargura, colunas: PorLargura[][], pesos?: number[] } }} Conteudo
 * `plano` (R596, D539): numa janela larga, o elemento principal ocupa quase tudo e o resto fica numa fila baixa de quatro ou cinco colunas, sem nada para percorrer.
 */
const ENTRE_COLUNAS = 3, AR_MAXIMO = 2;
/** As larguras do interior a partir das quais há duas e três colunas. */
export const PARA_DUAS = 106, PARA_TRES = 170;

const cabeca = s => (s.titulo ? 1 : 0);
const doMinimo = s => cabeca(s) + (s.desenhar ? s.minimo ?? 1 : (s.blocos ?? []).reduce((n, b) => n + b.length, 0));
const daColuna = seccoes => seccoes.reduce((n, s, k) => n + (k ? 1 : 0) + doMinimo(s), 0);

/** As colunas com as suas larguras e secções. @param {Conteudo} conteudo @param {number} largura */
function colunasDe({ colunas, pesos = colunas.map(() => 1), emDuas = [[0], [1, 2]] }, largura, todas = false) {
    const quantas = todas ? colunas.length : Math.min(colunas.length, largura >= PARA_TRES ? 3 : largura >= PARA_DUAS ? 2 : 1);
    const grupos = quantas === colunas.length ? colunas.map((_, k) => [k]) : quantas === 2 ? emDuas : [colunas.map((_, k) => k)];
    const pesosDe = grupos.map(g => (quantas === 2 && grupos.length < colunas.length ? Math.max(...g.map(k => pesos[k])) : g.reduce((n, k) => n + pesos[k], 0))), total = pesosDe.reduce((a, b) => a + b, 0), util = largura - ENTRE_COLUNAS * (grupos.length - 1);
    let usada = 0;
    return grupos.map((g, i) => {
        const l = i === grupos.length - 1 ? util - usada : Math.floor(util * pesosDe[i] / total);
        usada += l;
        return { largura: l, seccoes: g.flatMap(k => colunas[k] ?? []).map(f => f(l)).filter(Boolean) };
    });
}

/** Como se reparte a altura que sobra numa coluna. */
function espacos(seccoes, altura) {
    let livre = Math.max(0, altura - daColuna(seccoes));
    const elasticas = seccoes.filter(s => s.desenhar), mais = new Map(seccoes.map(s => [s, 0]));
    for (let volta = 0; livre > 0 && volta < 200; volta++) { // uma linha a cada uma, à vez, até ao ideal
        const podem = elasticas.filter(s => (s.minimo ?? 1) + mais.get(s) < (s.ideal ?? Infinity));
        if (!podem.length) break;
        for (const s of podem) if (livre > 0) { mais.set(s, mais.get(s) + 1); livre--; }
    }
    // o que ainda sobra: ar entre os blocos de cada secção, o mesmo em todas, e depois entre as secções
    const vaos = seccoes.reduce((n, s) => n + Math.max(0, (s.blocos?.length ?? 0) - 1), 0), ar = vaos ? Math.min(AR_MAXIMO, Math.floor(livre / vaos)) : 0;
    livre -= ar * vaos;
    const soAlgumas = ar < AR_MAXIMO ? seccoes.filter(s => s.blocos && s.blocos.length > 1).sort((a, b) => a.blocos.length - b.blocos.length).filter(s => { const n = s.blocos.length - 1; if (n > livre) return false; livre -= n; return true; }) : [];
    return { mais, ar, soAlgumas, entre: seccoes.length > 1 ? Math.min(2, Math.floor(livre / (seccoes.length - 1))) : 0 };
}
/** O mesmo afastamento em todas as colunas, o menor, para as filas de cartões ficarem à mesma altura. */
function espacosIguais(colunas, altura) {
    const todos = colunas.map(c => espacos(c.seccoes, altura)), ar = Math.min(...todos.map(e => e.ar)), entre = Math.min(...todos.map(e => e.entre)), elasticas = Math.min(...todos.flatMap(e => [...e.mais].filter(([s]) => s.desenhar).map(([, n]) => n)));
    return todos.map(e => ({ mais: new Map([...e.mais].map(([s, n]) => [s, s.desenhar ? elasticas : n])), ar, soAlgumas: [], entre }));
}

/** As linhas de uma coluna de secções com `altura` linhas para encher. */
function encher({ largura, seccoes }, altura, desloca, afastadas) {
    const { mais, ar, soAlgumas, entre } = afastadas ?? espacos(seccoes, altura), linhas = [], vazia = chave => linha(chave, ' ');
    seccoes.forEach((s, k) => {
        for (let j = 0; k && j <= entre; j++) linhas.push(vazia(`entre${k}.${j}`));
        if (s.titulo) linhas.push(tituloDaSeccao(s, largura, k));
        if (s.desenhar) {
            const alta = (s.minimo ?? 1) + mais.get(s), dela = s.desenhar(alta, desloca).slice(0, alta);
            linhas.push(...dela, ...Array.from({ length: alta - dela.length }, (_, j) => vazia(`fim${k}.${j}`)));
        } else (s.blocos ?? []).forEach((b, i) => { for (let j = 0; i && j < ar + (soAlgumas.includes(s) ? 1 : 0); j++) linhas.push(vazia(`ar${k}.${i}.${j}`)); linhas.push(...b); });
    });
    return linhas;
}

/** «Pontos de controlo ───────── 2 de 3»: o nome na cor de marca e a linha até ao fim da coluna. */
function tituloDaSeccao({ titulo, nota = '', cor = T.marca }, largura, chave) {
    const nome = caber(titulo, Math.min(largura, comprimento(titulo))), daNota = nota && comprimento(nome) + comprimento(nota) + 6 <= largura ? ` ${nota}` : '';
    return linha(`titulo${chave}`, t(nome, cor, { bold: true }), t(` ${'─'.repeat(Math.max(0, largura - comprimento(nome) - 1 - comprimento(daNota)))}`, T.linha), t(daNota, T.secundario));
}

/** R596 (D539): o plano principal, se a janela tiver largura e altura para o mostrar inteiro: a fila de baixo com a altura de que precisa, e o resto para o elemento principal. */
function planoQueCabe({ plano }, largura, altura) {
    if (!plano || largura < PARA_TRES) return null;
    const topo = plano.topo(largura), colunas = colunasDe(plano, largura, true), fila = Math.max(1, ...colunas.map(c => daColuna(c.seccoes))), livre = altura - fila - 1;
    return topo && livre >= doMinimo(topo) ? { topo, colunas, fila, livre } : null;
}
/** As linhas do plano principal: o elemento ao centro do que sobra por cima da fila. */
function desenharPlano({ topo, colunas, fila, livre }, largura) {
    const cabe = Math.min(Math.max(doMinimo(topo), livre - (topo.folga ?? 0)), topo.ideal ?? Infinity), alta = topo.alturas ? Math.max(...topo.alturas.filter(x => x <= cabe), doMinimo(topo)) : cabe, porCima = Math.ceil((livre - alta) / 2);
    const vazias = (chave, n) => Array.from({ length: n }, (_, k) => linha(`${chave}${k}`, ' ')), cheias = colunas.map(c => encher(c, fila, 0, { ...espacos(c.seccoes, fila), ar: 0, soAlgumas: [], entre: 0 }));
    return [...vazias('cima', porCima), ...encher({ largura, seccoes: [topo] }, alta, 0), ...vazias('baixo', livre - alta - porCima + 1), ...ladoALado(cheias, colunas, fila)];
}
const ladoALado = (cheias, colunas, altura) => Array.from({ length: altura }, (_, i) => h(Box, { key: `l${i}`, flexShrink: 0, height: 1 }, ...cheias.flatMap((c, k) => [
    ...(k ? [h(Box, { key: `d${k}`, width: ENTRE_COLUNAS, flexShrink: 0 }, linha('d', t(' │ ', T.linha)))] : []),
    h(Box, { key: `c${k}`, width: colunas[k].largura, flexShrink: 0, overflow: 'hidden' }, c[i] ?? linha('v', ' '))])));

/** As linhas de que o conteúdo precisa e as que ficam por ver: é até aí que ↑↓ percorrem. @param {Conteudo} conteudo @param {number} largura do interior @param {number} altura do interior */
export function medidaDoConteudo(conteudo, largura, altura) {
    const topo = conteudo.topo?.(largura) ?? null, colunas = colunasDe(conteudo, largura), doTopo = topo ? doMinimo(topo) + 1 : 0;
    const precisa = doTopo + Math.max(0, ...colunas.map(c => daColuna(c.seccoes))), comRolo = colunas.flatMap(c => c.seccoes.map(s => ({ s, c }))).find(({ s }) => s.rolo);
    const doRolo = comRolo ? Math.max(0, comRolo.s.rolo - ((comRolo.s.minimo ?? 1) + Math.max(0, altura - doTopo - daColuna(comRolo.c.seccoes)))) : 0;
    return { topo, colunas, doTopo, precisa, rolo: Math.max(0, precisa - altura), doRolo, porVer: Math.max(0, precisa - altura) + doRolo };
}

/**
 * As linhas do painel ampliado, cada uma com a largura toda. @param {Conteudo} conteudo @param {number} largura @param {number} altura @param {number} [desloca] quantas linhas já se andou para baixo
 * @returns {{ linhas: any[], de: number, ate: number, total: number, porVer: number }}
 */
export function desenharConteudo(conteudo, largura, altura, desloca = 0) {
    const plano = planoQueCabe(conteudo, largura, altura);
    if (plano) return { linhas: desenharPlano(plano, largura), de: 1, ate: altura, total: altura, porVer: 0, doTopo: plano.livre + 1, noPlano: true };
    const { topo, colunas, doTopo, precisa, rolo, porVer } = medidaDoConteudo(conteudo, largura, altura), total = Math.max(altura, precisa), andou = Math.max(0, Math.min(rolo, desloca)), noRolo = Math.max(0, Math.min(porVer, desloca) - rolo);
    const aMais = Math.max(0, total - precisa), cabe = topo ? doMinimo(topo) + (topo.desenhar ? Math.min(Math.max(0, (topo.ideal ?? Infinity) - (topo.minimo ?? 1)), aMais) : 0) : 0, daCabeca = Math.max(...(topo?.alturas ?? []).filter(x => x <= cabe), topo?.alturas ? doMinimo(topo) : cabe), resto = total - (topo ? daCabeca + 1 : 0);
    const iguais = conteudo.iguais ? espacosIguais(colunas, resto) : [], cheias = colunas.map((c, k) => encher(c, resto, noRolo, iguais[k]));
    const linhas = [
        ...(topo ? [...encher({ largura, seccoes: [topo] }, daCabeca, 0), linha('depois', ' ')] : []),
        ...ladoALado(cheias, colunas, resto)
    ];
    return { linhas: linhas.slice(andou, andou + altura), de: andou + 1, ate: Math.min(total, andou + altura), total, porVer, doTopo };
}

/**
 * Uma tabela com as colunas à medida do que têm. Cada uma: `[nome, valores, opções]`, com `cor` (uma, ou uma por linha), `forte`, `direita`, e `sai`: sem largura para todas saem primeiro as de número
 * maior. Só a última que ficar se pode cortar. @param {number} largura @param {[string, (string | number | null | undefined)[], { cor?: any, forte?: any, direita?: boolean, sai?: number }?][]} colunas
 * @returns {any[]} os nomes e uma linha por valor
 */
export function tabela(largura, colunas, { nomes = true, chave = 't' } = {}) {
    let ficam = colunas.map(([nome, valores, mais = {}]) => { const textos = valores.map(v => (v === null || v === undefined || v === '' ? '–' : String(v))); return { nome, textos, ...mais, l: Math.max(nomes ? comprimento(nome) : 0, ...textos.map(comprimento)) }; });
    const total = () => ficam.reduce((n, c, k) => n + c.l + (k ? 2 : 0), 0);
    while (total() > largura && ficam.some(c => c.sai)) { const pior = Math.max(...ficam.map(c => c.sai ?? 0)); ficam = ficam.filter(c => c.sai !== pior); }
    if (total() > largura) ficam.at(-1).l = Math.max(4, ficam.at(-1).l - (total() - largura));
    const n = Math.max(0, ...ficam.map(c => c.textos.length)), por = (texto, c) => (c.direita ? caber(texto, Math.min(c.l, comprimento(texto))).padStart(c.l) : caber(texto, c.l)), qual = (v, i) => (Array.isArray(v) ? v[i] : v);
    return [...(nomes ? [linha(`${chave}n`, t(ficam.map(c => por(c.nome, c)).join('  '), T.secundario))] : []),
        ...Array.from({ length: n }, (_, i) => linha(`${chave}${i}`, ...ficam.map((c, k) => t(`${k ? '  ' : ''}${por(c.textos[i], c)}`, c.textos[i] === '–' ? T.linha : qual(c.cor, i) ?? T.texto, { bold: Boolean(qual(c.forte, i)) }))))];
}

/** Um texto inteiro, nas linhas de que precisar. */
export const paragrafo = (chave, texto, largura, cor = T.secundario, recuo = 0) => quebrarEmLinhas(texto, largura - recuo).map((l, i) => linha(`${chave}.${i}`, ' '.repeat(recuo), t(l, cor)));
