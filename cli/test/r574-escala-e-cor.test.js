import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { painelDe } from './ajudas/paineis.js';

// R574 (D508): o gráfico da ligação tem uma escala em ms ao lado e cada coluna tem a cor do tempo de resposta que mostra, do verde ao vermelho.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { corDaResposta, curva, escalaDoGrafico, topoDaEscala, RESPOSTA_BOA_MS, RESPOSTA_MA_MS } = await import('../src/curva.js');
const { ASPETO: T, misturar } = await import('../src/aspeto.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), canais = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16));
const comTempos = (tempos, mais = {}) => {
    const e = ESTADOS_DEMO.find(x => x.id === 'espera'), estado = structuredClone(juntarPainel(e, painelDeDemonstracao(e))), l = estado.painel.aoVivo.ligacao;
    Object.assign(l, { amostras: tempos.map(ms => ({ em: '', estado: 200, ms })), ultimaMs: tempos.at(-1), ...mais });
    return estado;
};
const cru = (estado, colunas, linhas, props = {}) => renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: TECLAS_VIVAS, ...props }), { columns: colunas });
/** R591: as do topo da curva são as mesmas, esbatidas (oito tons); contam como a cor inteira. */
const INTEIRAS = new Map([T.sucesso, T.vermelho].flatMap(cor => Array.from({ length: 8 }, (_, i) => [misturar(cor, 0.35 + 0.65 * (i + 1) / 8).toUpperCase(), cor.toUpperCase()])));
/** As cores dos pontos do gráfico, por ordem. */
const coresDosPontos = q => [...q.matchAll(/38;2;(\d+);(\d+);(\d+)m((?:\u001B\[[0-9;]*m)*)[\u2801-\u28FF]+/gu)].map(m => `#${m.slice(1, 4).map(n => Number(n).toString(16).padStart(2, '0')).join('')}`.toUpperCase()).map(c => INTEIRAS.get(c) ?? c);

test('574: a cor vai do verde ao vermelho, sem saltos nem recuos, e só depende dos milissegundos', () => {
    assert.equal(corDaResposta(0), T.sucesso); assert.equal(corDaResposta(RESPOSTA_BOA_MS), T.sucesso);
    assert.equal(corDaResposta(RESPOSTA_MA_MS), T.vermelho); assert.equal(corDaResposta(30_000), T.vermelho);
    assert.equal(corDaResposta(Math.sqrt(RESPOSTA_BOA_MS * RESPOSTA_MA_MS)), T.aviso, 'o amarelo dos avisos fica a meio');
    const tons = Array.from({ length: 400 }, (_, i) => corDaResposta(50 + i * 6)), diferentes = tons.filter((c, i) => c !== tons[i - 1]);
    assert.equal(new Set(diferentes).size, diferentes.length, 'nunca volta a uma cor por onde já passou'); assert.ok(diferentes.length >= 10, `${diferentes.length} tons`);
    diferentes.slice(1).forEach((c, i) => assert.ok(canais(c).every((x, k) => Math.abs(x - canais(diferentes[i])[k]) <= 32), `${diferentes[i]} → ${c}`));
});

test('574: a escala vai de zero ao topo do gráfico, em divisões iguais e redondas, cada uma na sua altura', () => {
    for (const valores of [[60], [120], [180], [280], [380], [480], [700], [990], [1400], [2400], [29_000]]) for (let linhas = 1; linhas <= 24; linhas++) {
        const topo = topoDaEscala(valores), marcas = escalaDoGrafico(topo, linhas), onde = `${topo} em ${linhas}`;
        assert.equal(marcas.length, linhas, onde); assert.equal(marcas[0], topo, onde); if (linhas >= 2) assert.equal(marcas.at(-1), 0, onde);
        const escritas = marcas.flatMap((v, k) => (v === null ? [] : [[v, k]])), passo = escritas.length > 1 ? escritas[0][0] - escritas[1][0] : topo;
        escritas.slice(1).forEach(([v], k) => assert.equal(escritas[k][0] - v, passo, `${onde}: divisões iguais`));
        for (const [v, k] of escritas) { assert.equal(v % 5, 0, `${onde}: ${v} é redondo`); assert.ok(v / topo * linhas >= linhas - 1 - k - 1e-9 && v / topo * linhas <= linhas - k + 1e-9, `${onde}: ${v} está na linha ${k}`); }
        if (escritas.length > 3) assert.match(String(passo), /^(?:1|2|25|5)0*$/, `${onde}: de ${passo} em ${passo}`);
        if (linhas >= 5) assert.ok(escritas.length >= 3, `${onde}: com altura, também o meio`);
    }
});

test('574: cada coluna do gráfico diz o tempo que mostra; um pico entre duas respostas boas não se esconde', () => {
    const c = curva([...Array(20).fill(80), 1200, ...Array(20).fill(80)], 60, 5);
    assert.equal(c.tempos.length, 60); assert.ok(Math.max(...c.tempos) > 1000); assert.equal(c.tempos[0], 80); assert.equal(c.tempos.at(-1), 80);
    assert.deepEqual(curva([], 5, 2).tempos, []);
});

test('574: no ecrã, a escala lê-se em ms ao lado do gráfico, alinhada, e o gráfico nunca passa da moldura', () => {
    for (const [c, l] of [[100, 30], [120, 36], [140, 45], [216, 62]]) for (const tempos of [Array(40).fill(80), [...Array(39).fill(300), 2400]]) {
        const p = painelDe(semCor(cru(comTempos(tempos), c, l)), 'Ligação'), grafico = p.linhas.filter(x => /[\u2801-\u28FF]/u.test(x)), topo = topoDaEscala(tempos), onde = `${c}×${l}\n${p.linhas.join('\n')}`;
        assert.ok(p.linhas.some(x => x.trimStart().startsWith(`${topo} ms`)), onde); assert.match(p.linhas.findLast(x => /[\u2801-\u28FF]/u.test(x)), /^ *0 ms [\u2801-\u28FF]+$/u, onde);
        const inicio = grafico.at(-1).search(/[\u2801-\u28FF]/u); assert.ok(p.linhas.filter(x => /^ *\d+ ms(?: |$)/.test(x)).every(x => /^ *\d+ ms/.exec(x)[0].length === inicio - 1), `${onde}: a escala acaba na mesma coluna`);
        assert.ok(grafico.every(x => x.search(/[\u2801-\u28FF]/u) >= inicio), onde); assert.doesNotMatch(p.linhas.join('\n'), /…/, onde);
    }
});

test('574: uma ligação boa fica toda verde, uma má toda vermelha, e um pico só muda a cor onde aconteceu', () => {
    const cores = tempos => new Set(coresDosPontos(cru(comTempos(tempos), 140, 45)));
    assert.deepEqual([...cores(Array(40).fill(80))], [T.sucesso.toUpperCase()]); assert.deepEqual([...cores(Array(40).fill(3000))], [T.vermelho.toUpperCase()]);
    const pico = cores([...Array(30).fill(80), 2500, ...Array(9).fill(80)]); assert.ok(pico.has(T.sucesso.toUpperCase()) && pico.has(T.vermelho.toUpperCase()));
    const parado = comTempos(Array(40).fill(80)); parado.painel.aoVivo.ativo = false;
    assert.deepEqual(new Set(coresDosPontos(cru(parado, 140, 45))), cores(Array(40).fill(80)), 'com ou sem corrida, a mesma cor');
});

test('574: o número da última resposta tem a cor do gráfico, e com largura há uma legenda da cor', () => {
    const numero = ms => new RegExp(`38;2;${canais(corDaResposta(ms)).join(';')}m(?:\\u001B\\[[0-9;]*m)*${ms} ms`, 'u');
    for (const ms of [80, 450, 3000]) assert.match(cru(comTempos(Array(20).fill(ms)), 140, 45), numero(ms), `${ms}`);
    const larga = painelDe(semCor(cru(comTempos(Array(20).fill(80)), 216, 62)), 'Ligação').linhas[0];
    assert.match(larga, new RegExp(`^Resposta +80 ms +Cor +${RESPOSTA_BOA_MS} ms ━+ ${RESPOSTA_MA_MS} ms$`));
    const sem = painelDe(semCor(cru(comTempos([], { ultimaMs: null }), 140, 45)), 'Ligação').texto; assert.match(sem, /Resposta +sem dados/); assert.doesNotMatch(sem, /\b0 ms|NaN|null|undefined/);
});
