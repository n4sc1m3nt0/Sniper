import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
process.env.TZ = 'Europe/Lisbon';
const { default: Output, CACHES } = await import('../ink/build/output.js');
const { default: Original } = await import('./ajudas/ink-original/output.js');
const { default: limpar, CACHE_DA_LIMPEZA } = await import('../ink/build/sanitize-ansi.js');
const { renderToString } = await import('ink');
const { App } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { abrirApp } = await import('./ajudas/terminal.js');

// R582 (D517): a Ink vive em `cli/ink`, adaptada ao Sniper: só volta a desenhar as linhas que mudaram. A original fica em `ajudas/ink-original` para se provar que o desenho é o mesmo.

/** O mesmo desenho nas duas versões. */
function comparar(largura, altura, operacoes, quando) {
    const nossa = new Output({ width: largura, height: altura }), original = new Original({ width: largura, height: altura });
    for (const alvo of [nossa, original]) for (const [metodo, ...args] of operacoes) alvo[metodo](...args);
    assert.deepEqual(nossa.get(), original.get(), quando);
}

/** Números ao acaso que se repetem de corrida para corrida. */
function sorteio(semente) { let s = semente; return n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); }; }

test('582: em 6000 desenhos ao acaso, com cores, recortes, sobreposições e letras largas, sai o mesmo que na Ink original', () => {
    const d = sorteio(582);
    const pedacos = ['olá', '  ', '█▓▒', '日本', '👩‍🚀', '\u001B[31mvermelho\u001B[39m', '\u001B[1;44mfundo\u001B[22;49m', '\u001B[38;2;1;2;3mrgb', '\u001B[0m', 'é', 'e\u0301', '\u200B', '\n', '\n\n', '─┐', 'a'.repeat(30), '\u001B]8;;https://exemplo.pt\u0007liga\u001B]8;;\u0007'];
    const transformar = [t => `\u001B[42m${t}\u001B[49m`, (t, i) => `${i}${t}`, t => t.toUpperCase(), () => ''];
    for (let caso = 0; caso < 6000; caso++) {
        const operacoes = [];
        let abertos = 0;
        for (let k = 1 + d(8); k > 0; k--) {
            if (d(5) === 0) { const x = d(2) ? { x1: d(12) - 2, x2: d(30) } : {}, y = d(2) ? { y1: d(4) - 1, y2: d(8) } : {}; operacoes.push(['clip', { ...x, ...y }]); abertos++; } else if (abertos && d(4) === 0) { operacoes.push(['unclip']); abertos--; }
            operacoes.push(['write', d(26) - 4, d(8) - 2, Array.from({ length: 1 + d(5) }, () => pedacos[d(pedacos.length)]).join(''), { transformers: d(3) ? [] : [transformar[d(transformar.length)]] }]);
        }
        comparar(1 + d(28), d(7), operacoes, `caso ${caso}: ${JSON.stringify(operacoes)}`);
    }
});

test('582: os ecrãs do sniper saem iguais aos da Ink original, em vários tamanhos', () => {
    const nosso = Output.prototype.get;
    let comparados = 0;
    Output.prototype.get = function () {
        const original = new Original({ width: this.width, height: this.height });
        original.operations = this.operations;
        const r = nosso.call(this);
        assert.deepEqual(r, original.get());
        comparados++;
        return r;
    };
    try {
        for (const [colunas, linhas] of [[60, 20], [80, 24], [120, 36], [216, 62]]) {
            for (const estado of ESTADOS_DEMO) renderToString(h(App, { ler: () => estado, lerPainel: () => painelDeDemonstracao(estado), colunas, linhas, semMovimento: true }), { columns: colunas });
        }
    } finally { Output.prototype.get = nosso; }
    assert.ok(comparados >= 4 * ESTADOS_DEMO.length, `${comparados}`);
});

test('582: de uma imagem para a outra só se compõem as linhas que mudaram', () => {
    const compor = Output.prototype.composeRow;
    let compostas = 0;
    Output.prototype.composeRow = function (...args) { compostas++; return compor.apply(this, args); };
    const imagem = valor => {
        compostas = 0;
        const o = new Output({ width: 40, height: 12 });
        for (let y = 0; y < 12; y++) o.write(0, y, `\u001B[32mlinha r582 ${y}\u001B[39m ${y === 5 ? valor : ''}`, { transformers: [] });
        o.get();
        return compostas;
    };
    try {
        assert.equal(imagem('a'), 12);
        assert.equal(imagem('a'), 0);
        assert.equal(imagem('b'), 1);
    } finally { Output.prototype.composeRow = compor; }
});

test('582: a mesma linha em larguras diferentes não se confunde', () => {
    for (const largura of [4, 9, 20]) comparar(largura, 2, [['write', 0, 0, 'abc', { transformers: [] }], ['write', largura - 1, 0, '日', { transformers: [] }]], `${largura}`);
});

test('582: o que se guarda entre imagens tem um limite', () => {
    for (let i = 0; i < 12_000; i++) {
        const o = new Output({ width: 20, height: 1 });
        o.write(0, 0, `\u001B[3${i % 8}m${i}\u001B[39m\nx`, { transformers: [] });
        o.get();
        limpar(`\u001B[31m${i}`);
    }
    for (const [nome, cache] of Object.entries({ ...CACHES, limpeza: CACHE_DA_LIMPEZA })) assert.ok(cache.size > 0 && cache.size <= 2 * cache.maxSize && cache.maxSize <= 4096, `${nome}: ${cache.size}`);
});

test('582: a limpeza dos textos dá o mesmo à primeira e à segunda vez', () => {
    for (const texto of ['', 'olá', '\u001B[31ma\u001B[39m', 'a\u001B[2Jb', 'x\u0007y', '\u001B[38:2::1:2:3mz']) assert.equal(limpar(texto), limpar(texto));
    assert.equal(limpar('a\u001B[2Jb'), 'ab');
    assert.equal(limpar('x\u0007y'), 'xy');
});

test('582: a Ink que corre é a do projeto, com a licença e a lista das alterações', () => {
    const pasta = new URL('../ink/', import.meta.url);
    assert.equal(realpathSync(fileURLToPath(new URL('../node_modules/ink', import.meta.url))), realpathSync(fileURLToPath(pasta)));
    assert.match(readFileSync(new URL('license', pasta), 'utf8'), /MIT License[\s\S]*Vadym Demedes/u);
    assert.ok(existsSync(new URL('ALTERACOES.md', pasta)));
    const { dependencies } = JSON.parse(readFileSync(new URL('package.json', pasta), 'utf8'));
    for (const [nome, versao] of Object.entries(dependencies)) assert.match(versao, /^\d+\.\d+\.\d+$/u, `${nome} fixado exatamente`);
});

test('582: escrever só as linhas que mudaram deixa no terminal o mesmo que escrever o ecrã todo', async () => {
    // espera que os dois ecrãs deixem de receber texto e fiquem iguais (5 s no máximo): com o computador ocupado, um pode desenhar mais tarde do que o outro
    const assentar = async () => {
        for (let t = 0, quietos = 0, antes = ''; t < 5000 && quietos < 4; t += 25) {
            await new Promise(r => setTimeout(r, 25));
            const agora = `${inteira.terminal.recebidos} ${soMudancas.terminal.recebidos}`;
            quietos = agora === antes && soMudancas.terminal.texto() === inteira.terminal.texto() ? quietos + 1 : 0;
            antes = agora;
        }
    };
    const inteira = abrirApp(120, 36), soMudancas = abrirApp(120, 36, 'espera', { incrementalRendering: true });
    try {
        await assentar();
        for (const passo of [null, '1', '\r', '\u001B', '3', '\t', '?', '\u001B', [80, 24], [140, 40], 'c', '\u001B', [100, 30], '/', 'a', '\u001B']) {
            for (const app of [inteira, soMudancas]) { if (Array.isArray(passo)) app.mudar(...passo); else if (passo) app.carregar(passo); }
            await assentar();
            assert.equal(soMudancas.terminal.texto(), inteira.terminal.texto(), `depois de ${JSON.stringify(passo)}`);
        }
        assert.ok(soMudancas.terminal.recebidos < inteira.terminal.recebidos, 'e escreve menos');
        assert.ok(soMudancas.terminal.texto().trim().length > 500);
    } finally { inteira.fechar(); soMudancas.fechar(); }
});

test('582: o sniper abre com a escrita das mudanças ligada', () => {
    assert.match(readFileSync(new URL('../src/entrada.js', import.meta.url), 'utf8'), /incrementalRendering: true/u);
});
