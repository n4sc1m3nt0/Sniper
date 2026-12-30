import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';

// R592 (D527): o screensaver é o ecrã do sniper, com as cores de sempre, e as peças a mexer-se como num painel de mostradores. Nada se corta nem sai do lugar.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const M = await import('../src/mostrador.js');
const { EcraScreensaver } = await import('../src/ecra-screensaver.js');
const { algarismos, TAMANHOS_DOS_ALGARISMOS } = await import('../src/paineis.js');

const semCor = q => q.replace(/\u001B\[[\d;]*m/g, ''), desenhar = (ms, c, l) => semCor(renderToString(h(EcraScreensaver, { ms, colunas: c, linhas: l }), { columns: c }));
const JANELAS = [[207, 58], [160, 48], [120, 36], [100, 30], [80, 24], [50, 16]];
/** Um instante a meio de cada forma do painel `n`. */
const aMeio = (n, formas) => Object.keys(formas).map((nome, k) => [nome, k * M.DURA_MS[n] - n * 617 + M.DURA_MS[n] / 2]).map(([nome, ms]) => [nome, ms < 0 ? ms + Object.keys(formas).length * M.DURA_MS[n] : ms]);

test('592: em qualquer janela, os painéis ficam inteiros, no mesmo lugar e sem nada cortado', () => {
    for (const [c, l] of JANELAS) {
        const moldura = q => q.split('\n').map(x => [...x].map((ch, i) => (/[╭╮╰╯]/.test(ch) ? i : '')).join(' ').trim()).join('\n');
        const primeira = moldura(desenhar(3000, c, l));
        for (let ms = 0; ms < 100_000; ms += 3700) {
            const q = desenhar(ms, c, l), linhas = q.split('\n');
            assert.equal(linhas.length, l, `${c}×${l} ${ms}`); assert.ok(linhas.every(x => [...x].length <= c));
            assert.equal(moldura(q), primeira, `${c}×${l} aos ${ms}: as molduras mudaram de sítio`);
            assert.doesNotMatch(q.replace(/… mais \d+/g, ''), /…|undefined|NaN|null/, `${c}×${l} aos ${ms}`);
        }
    }
});

test('592: os algarismos correm de várias maneiras, sempre no lugar dos verdadeiros', () => {
    const vistos = new Set();
    for (const [nome, ms] of aMeio(1, M.FORMAS_DOS_ALGARISMOS)) {
        const passos = new Set();
        for (const tamanho of TAMANHOS_DOS_ALGARISMOS) for (let d = 0; d < 2400; d += 120) {
            const g = M.algarismosEm(ms + d)('88:88:88', tamanho), certo = algarismos('88:88:88', tamanho);
            assert.equal(g.length, certo.length); assert.ok(g.every((l, i) => l.length === certo[i].length && /^[█ ]*$/.test(l)), nome);
            if (tamanho[0] === 4) passos.add(g.join('\n'));
        }
        assert.ok(passos.size >= 6, `${nome}: ${passos.size} posições`);
        vistos.add([...passos].join('|'));
    }
    assert.equal(vistos.size, Object.keys(M.FORMAS_DOS_ALGARISMOS).length);
});

test('592: a roleta pára em algarismos inteiros', () => {
    const [, ms] = aMeio(1, M.FORMAS_DOS_ALGARISMOS).find(([nome]) => nome === 'roleta'), inteiros = new Set([...'0123456789'].map(x => algarismos(x, [2, 1]).join('\n')));
    const primeiro = Array.from({ length: 60 }, (_, i) => M.algarismosEm(ms - 3000 + i * 100)('88:88:88', [2, 1]).map(l => l.slice(0, 6)).join('\n'));
    assert.ok(primeiro.filter(g => inteiros.has(g)).length >= 10); assert.ok(primeiro.some(g => !inteiros.has(g)), 'e pelo caminho vê-se a roda entre dois');
});

test('592: o gráfico, as barras e os blocos têm várias formas de onda, todas entre zero e o máximo e todas em movimento', () => {
    for (const [nome, f] of Object.entries(M.FORMAS_DO_GRAFICO)) {
        const perfis = new Set();
        for (let s = 0; s < 6; s += 0.25) { const v = Array.from({ length: 40 }, (_, x) => f(x, s)); assert.ok(v.every(y => y >= 0 && y <= 1.05), `${nome}: ${Math.min(...v)} a ${Math.max(...v)}`); perfis.add(v.map(y => y.toFixed(2)).join()); }
        assert.ok(perfis.size > 8, nome);
    }
    for (const [formas, lugares] of [[M.FORMAS_DAS_BARRAS, Array.from({ length: 12 }, (_, j) => [j, 12])], [M.FORMAS_DOS_BLOCOS, Array.from({ length: 20 }, (_, j) => [j % 5, Math.floor(j / 5)])]]) for (const [nome, f] of Object.entries(formas)) {
        const vistos = Array.from({ length: 200 }, (_, i) => lugares.map(l => Math.min(1, Math.max(0, f(...l, i / 20)))));
        assert.ok(vistos.flat().some(v => v < 0.1) && vistos.flat().some(v => v > 0.9), `${nome}: vai do vazio ao cheio`);
        vistos.slice(1).forEach((v, i) => v.forEach((x, j) => assert.ok(Math.abs(x - vistos[i][j]) < 0.65, `${nome}: salto`)));
    }
});

test('592: no ecrã mexe-se tudo: algarismos, gráfico, barras, blocos, verificações, cadeiras, sequência e registo', () => {
    const de = ms => { const e = M.estadoDoMostrador(ms); return { grafico: e.painel.aoVivo.ligacao.ultimaMs, barras: [...e.animacao.vagas.values()].map(v => v.de.toFixed(1)).join(), blocos: e.painel.semana.aulas.map(a => e.animacao.acesa(a)).join(), luzes: e.prontidao.map(p => p.ok).join(), cadeiras: e.alvos.map(a => a.passo).join(), sequencia: [...e.animacao.previsao.values()].map(v => v.toFixed(2)).join(), registo: e.registo[0].texto + e.registo[0].hora, percurso: e.animacao.percurso.toFixed(2), tecla: e.animacao.tecla, moldura: e.animacao.moldura }; };
    const vistos = Array.from({ length: 40 }, (_, i) => de(2000 + i * 200));
    for (const peca of Object.keys(vistos[0])) assert.ok(new Set(vistos.map(v => v[peca])).size >= 4, peca);
});

test('593: no screensaver nenhum painel se apaga: o conteúdo de todos fica à vista do princípio ao fim', () => {
    for (let ms = 0; ms < 100_000; ms += 1100) {
        const q = desenhar(ms, 207, 58);
        for (const sinal of ['Avisos', 'Cor  100 ms', 'segunda', 'negrito a escolhida', 'Cadeira A', 'Configurações', 'cadeira  turma']) assert.ok(q.includes(sinal), `${sinal} aos ${ms}`);
    }
    for (const n of Object.keys(M.DURA_MS).map(Number)) for (let ms = 0; ms < 30_000; ms += 50) { const { forca } = M.atoDo(n, ms); assert.ok(forca >= 0 && forca <= 1); }
});

test('593: de uma forma para a seguinte os algarismos passam pelo 8, sem salto', () => {
    const oitos = algarismos('88:88:88', [4, 2]).join('\n'), mudancas = [];
    for (let ms = 10; ms < 80_000; ms += 10) if (M.atoDo(1, ms).k !== M.atoDo(1, ms - 10).k) mudancas.push(ms);
    assert.ok(mudancas.length >= 10);
    for (const ms of mudancas) for (const quando of [ms - 10, ms]) assert.equal(M.algarismosEm(quando)('88:88:88', [4, 2]).join('\n'), oitos, `aos ${quando}`);
});

test('592: as cores são as do sniper: o screensaver não escreve nenhuma', () => {
    assert.doesNotMatch(readFileSync(new URL('../src/mostrador.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ecra-screensaver.js', import.meta.url), 'utf8'), /aspeto|#[0-9A-Fa-f]{6}|misturar|TextoIA|REFLEXO|color/);
});

test('592: a mesma imagem para o mesmo instante, com dados de exemplo e sem ler nada', () => {
    assert.equal(desenhar(1234, 100, 30), desenhar(1234, 100, 30)); assert.match(desenhar(1234, 100, 30), /SCREENSAVER/);
    for (const f of ['mostrador', 'ecra-screensaver']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), /node:|fetch\(|require\(|process\.|Math\.random|Date\.now/);
});

test('592: ao lado dos algarismos, as horas dos pontos de controlo cabem inteiras', async () => {
    const { EcraEstado } = await import('../src/ecra-estado.js'), { estadoDoQuadro, cicloDaDemonstracao } = await import('../src/ciclo-da-demonstracao.js'), estado = estadoDoQuadro(cicloDaDemonstracao()[2]);
    for (let c = 180; c <= 240; c += 10) for (const l of [28, 30, 32]) assert.doesNotMatch(semCor(renderToString(h(EcraEstado, { estado, colunas: c, linhas: l, vivas: new Set() }), { columns: c })), /T-\d+ +\d\d:[\d:]*…/, `${c}×${l}`);
});

test('592: no ecrã, os algarismos desenhados são os do movimento, e os nomes das verificações não mudam quando se apagam', async () => {
    const { comBarras } = await import('./ajudas/barras-do-grafico.js'), ecra = ms => comBarras(renderToString(h(EcraScreensaver, { ms, colunas: 160, linhas: 48 }), { columns: 160 })), vistos = new Set();
    for (let ms = 2000; ms < 5000; ms += 250) vistos.add(ecra(ms).split('\n').slice(3, 14).map(l => l.slice(1, 60).replace(/[^█ ]/g, '')).join('\n'));
    assert.ok(vistos.size >= 8, `${vistos.size} imagens dos algarismos`);
    for (let ms = 0; ms < 60_000; ms += 1300) assert.doesNotMatch(ecra(ms), /Monitor e avisos/);
});
