import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';

// R591 (D525): o screensaver só mostra as cores e as luzes da CLI: sem relógio, sem texto e sem dados. Cada imagem sai do instante; nada pisca e nada tem costuras.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const { luzesEm, desenhosEm, DESENHOS, DESENHO_MS, PASSAGEM_MS, CORES_DAS_LUZES } = await import('../src/luzes.js');
const { EcraScreensaver } = await import('../src/ecra-screensaver.js');
const { ASPETO: T, CORES_DAS_UCS } = await import('../src/aspeto.js');

const canais = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16));
const JANELAS = [[216, 62], [207, 58], [120, 36], [100, 30], [81, 24], [60, 24], [40, 20], [30, 10], [12, 5]], VOLTA_MS = DESENHO_MS * Object.keys(DESENHOS).length;
/** A cor de cada célula. */
const mapa = (ms, colunas, linhas) => luzesEm({ ms, colunas, linhas }).map(l => l.flatMap(([texto, cor, moldura]) => [...texto].map(ch => ({ ch, cor, moldura }))));
/** O que o terminal mostra: por célula, `letra|frente|fundo`; num espaço a cor da letra não conta. */
function noTerminal(q) {
    return q.split('\n').map(l => {
        let f = '', b = ''; const fora = [];
        for (const m of l.matchAll(/\u001B\[([\d;]*)m|(.)/gu)) {
            if (m[2] !== undefined) { fora.push(`${m[2]}|${m[2] === ' ' ? '' : f}|${b}`); continue; }
            const n = m[1].split(';');
            for (let i = 0; i < n.length; i++) { if (n[i] === '38') { f = n.slice(i + 2, i + 5).join(); i += 4; } else if (n[i] === '48') { b = n.slice(i + 2, i + 5).join(); i += 4; } else if (n[i] === '39') f = ''; else if (n[i] === '49') b = ''; else if (['0', ''].includes(n[i])) f = b = ''; }
        }
        return fora;
    });
}
const desenhar = (ms, colunas, linhas) => renderToString(h(EcraScreensaver, { ms, colunas, linhas }), { columns: colunas });

test('591: enche a janela, só com luzes e molduras, que nunca mudam de sítio', () => {
    for (const [c, l] of JANELAS) {
        const lugares = new Set();
        for (let ms = 0; ms < VOLTA_MS; ms += 7300) {
            const m = mapa(ms, c, l);
            assert.equal(m.length, l); assert.ok(m.every(f => f.length === c), `${c}×${l}`);
            assert.ok(m.flat().every(x => (x.moldura ? '╭╮╰╯─│'.includes(x.ch) : x.ch === ' ')));
            lugares.add(m.map(f => f.map(x => x.ch).join('')).join('\n'));
        }
        assert.equal(lugares.size, 1, `${c}×${l}`);
    }
});

test('591: o ecrã é a imagem, célula a célula, também com menos cores', () => {
    for (const [c, l] of JANELAS) for (const ms of [0, 9500, 40_000]) {
        const esperado = mapa(ms, c, l).map(f => f.map(x => (x.moldura ? `${x.ch}|${canais(x.cor)}|${canais(T.fundo)}` : ` ||${canais(x.cor)}`)));
        assert.deepEqual(noTerminal(desenhar(ms, c, l)), esperado, `${c}×${l}`);
    }
    process.env.FORCE_COLOR = '2';
    try { assert.equal(noTerminal(desenhar(0, 60, 24)).length, 24); } finally { process.env.FORCE_COLOR = '3'; }
});

test('591: as cores são as da CLI, e todas aparecem', () => {
    assert.ok(CORES_DAS_LUZES.every(cor => [...Object.values(T), ...CORES_DAS_UCS].includes(cor)));
    const vistas = new Set();
    for (let ms = 0; ms < VOLTA_MS; ms += 1900) for (const x of mapa(ms, 120, 36).flat()) vistas.add(x.cor.toUpperCase());
    for (const cor of CORES_DAS_LUZES) assert.ok(vistas.has(cor.toUpperCase()), cor);
});

test('591: nunca pára, e nada pisca: de uma imagem para a seguinte cada luz muda pouco', () => {
    let antes = mapa(0, 100, 30).flat();
    for (let ms = 34; ms < VOLTA_MS; ms += 34) {
        const agora = mapa(ms, 100, 30).flat();
        if (ms % 340 === 0) assert.ok(agora.some((x, i) => x.cor !== mapaDeHaPouco[i].cor), `parado aos ${ms}`);
        if (ms % 340 === 34) mapaDeHaPouco = antes;
        // no centro da roda e no do túnel as faixas juntam-se; conta-se o resto do ecrã
        const saltos = agora.filter((x, i) => Math.max(...canais(x.cor).map((v, k) => Math.abs(v - canais(antes[i].cor)[k]))) > 130).length;
        assert.ok(saltos / agora.length < 0.02, `${ms}: ${saltos} saltos`);
        antes = agora;
    }
});
let mapaDeHaPouco = mapa(0, 100, 30).flat();

test('591: sem costuras: o ângulo entra em cada desenho um número inteiro de vezes', () => {
    for (const [nome, desenho] of Object.entries(DESENHOS)) for (const r of [3, 10, 25]) for (const s of [0, 4.2, 71]) {
        const em = a => desenho({ x: -r, y: 0, r, a, m: 15, s }), [luz1, tom1] = em(0.5), [luz2, tom2] = em(-0.5);
        for (const d of [luz1 - luz2, tom1 - tom2]) assert.ok(Math.abs(d - Math.round(d)) < 1e-9, `${nome}: ${d}`);
    }
});

test('591: percorre todos os desenhos e volta ao primeiro; cada um dá lugar ao seguinte sem saltos', () => {
    const vistos = new Set();
    for (let ms = 0; ms < VOLTA_MS; ms += 500) { const d = desenhosEm(ms); vistos.add(d.de); assert.ok(d.parte >= 0 && d.parte < 1); assert.notEqual(d.de, d.para); }
    assert.deepEqual([...vistos], Object.keys(DESENHOS)); assert.equal(desenhosEm(VOLTA_MS).de, desenhosEm(0).de);
    assert.equal(desenhosEm(DESENHO_MS - PASSAGEM_MS - 1).parte, 0); assert.ok(desenhosEm(DESENHO_MS - 1).parte > 0.99); assert.equal(desenhosEm(DESENHO_MS).de, desenhosEm(DESENHO_MS - 1).para);
});

test('591: a mesma imagem para o mesmo instante, sem ler nada nem usar o acaso', () => {
    assert.equal(desenhar(1234, 100, 30), desenhar(1234, 100, 30));
    assert.doesNotMatch(readFileSync(new URL('../src/luzes.js', import.meta.url), 'utf8'), /node:|fetch\(|require\(|process\.|Math\.random|Date\.now|demonstracao/);
});

test('591: na Ink adaptada, só uma linha que ocupa a largura toda segue o caminho rápido; as outras saem como na original', async () => {
    const { default: Output } = await import('../ink/build/output.js'), { default: Original } = await import('./ajudas/ink-original/output.js');
    const linha = `\u001B[38;2;1;2;3;48;2;4;5;6m${'─'.repeat(6)}\u001B[39;49m`;
    const sair = (Tipo, largura) => { const o = new Tipo({ width: largura, height: 1 }); o.write(0, 0, linha, { transformers: [] }); return o.get().output; };
    assert.equal(sair(Output, 6), linha);
    assert.equal(sair(Output, 10), sair(Original, 10));
});
