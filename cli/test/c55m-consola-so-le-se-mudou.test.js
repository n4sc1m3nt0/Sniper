import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createElement as h } from 'react';

// C5.5m (AC, custo em repouso, R394): a Consola relia e reprocessava o fim do `agendador.log` a cada 250 ms mesmo sem nada a mudar, e devolvia um array novo de cada vez,
// o que obrigava a app a redesenhar-se a 4 Hz em repouso (7,5 % de CPU no estado sem dados, medido na R369). `criarLeitorDaConsola` compara o `mtime` e o tamanho antes de ler e,
// se nada mudou, devolve o MESMO array da leitura anterior (o React não redesenha). Só lê; nunca escreve. Dados inventados, numa pasta temporária.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { criarLeitorDaConsola, lerConsola, PainelConsola } = await import('../src/consola.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, '');

function pasta() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-c55m-'));
    const log = path.join(dir, 'agendador.log');
    return { dir, log, limpar: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
/** Escreve e garante um `mtime` diferente do anterior (alguns sistemas só têm resolução de 1 s). */
function escrever(log, texto, segundos) {
    fs.writeFileSync(log, texto);
    const t = new Date(Date.UTC(2026, 11, 1, 10, 0, segundos));
    fs.utimesSync(log, t, t);
}

test('sem alterações ao ficheiro, devolve o mesmo array e não volta a ler o conteúdo', () => {
    const p = pasta();
    try {
        escrever(p.log, 'a1\na2\na3\n', 0);
        let aberturas = 0;
        const ler = criarLeitorDaConsola(p.log, 200, { aoLer: () => { aberturas++; } });
        const primeira = ler();
        assert.deepEqual(primeira, ['a1', 'a2', 'a3']);
        assert.equal(aberturas, 1);
        for (let i = 0; i < 5; i++) assert.equal(ler(), primeira, 'o mesmo array (identidade), para o React não redesenhar');
        assert.equal(aberturas, 1, 'nada mudou: não leu outra vez');
    } finally { p.limpar(); }
});

test('com o ficheiro alterado (mtime ou tamanho), lê outra vez e devolve as linhas novas', () => {
    const p = pasta();
    try {
        escrever(p.log, 'a1\na2\n', 0);
        const ler = criarLeitorDaConsola(p.log, 200);
        const antes = ler();
        escrever(p.log, 'a1\na2\na3\n', 1); // mtime e tamanho novos
        const depois = ler();
        assert.notEqual(depois, antes);
        assert.deepEqual(depois, ['a1', 'a2', 'a3']);
        escrever(p.log, 'b1\nb2\nb3\n', 2); // o mesmo tamanho, só o mtime muda
        assert.deepEqual(ler(), ['b1', 'b2', 'b3']);
        const mtime = fs.statSync(p.log).mtimeMs;
        fs.appendFileSync(p.log, 'b4\n');
        fs.utimesSync(p.log, new Date(mtime), new Date(mtime)); // o mtime igual mas o tamanho novo
        assert.deepEqual(ler(), ['b1', 'b2', 'b3', 'b4']);
    } finally { p.limpar(); }
});

test('um log rodado (ficheiro novo no mesmo caminho, o mesmo tamanho e o mesmo mtime) também se relê', () => {
    const p = pasta();
    try {
        escrever(p.log, 'a1\na2\n', 0);
        const ler = criarLeitorDaConsola(p.log, 200);
        assert.deepEqual(ler(), ['a1', 'a2']);
        const novo = path.join(p.dir, 'novo.log');
        escrever(novo, 'z1\nz2\n', 0); // o mesmo tamanho e o mesmo mtime
        fs.renameSync(novo, p.log); // o `ino` é outro
        assert.deepEqual(ler(), ['z1', 'z2']);
    } finally { p.limpar(); }
});

test('sem ficheiro: devolve vazio (o mesmo array de cada vez); quando o ficheiro aparece, lê-o; se desaparece, volta a vazio', () => {
    const p = pasta();
    try {
        const ler = criarLeitorDaConsola(p.log, 200);
        const vazio = ler();
        assert.deepEqual(vazio, []);
        assert.equal(ler(), vazio);
        escrever(p.log, 'x1\n', 0);
        assert.deepEqual(ler(), ['x1']);
        fs.rmSync(p.log);
        assert.deepEqual(ler(), []);
    } finally { p.limpar(); }
});

test('o leitor devolve o mesmo que `lerConsola` e nunca escreve no ficheiro', () => {
    const p = pasta();
    try {
        escrever(p.log, ['2026-12-01T10:00:00.000Z Agendador \u001B[2Jiniciado\u0007.\r', '', 'a3', 'a4'].join('\n'), 0);
        const antes = fs.statSync(p.log).mtimeMs;
        const ler = criarLeitorDaConsola(p.log, 3);
        assert.deepEqual(ler(), lerConsola(p.log, 3));
        ler(); ler();
        assert.equal(fs.statSync(p.log).mtimeMs, antes, 'só lê');
    } finally { p.limpar(); }
});

test('a app não se redesenha enquanto o log não muda, e mostra a linha nova quando muda', async () => {
    const p = pasta();
    try {
        escrever(p.log, 'linha 1\nlinha 2\n', 0);
        const ler = criarLeitorDaConsola(p.log, 200);
        const a = render(h(App, { lerConsola: ler, intervaloConsolaMs: 100, semMovimento: true }));
        try {
            a.stdin.write('8'); await esperar(60); // R568: a 100×30 a Consola abre-se com a tecla dela
            assert.match(semCor(a.lastFrame()), /linha 2/);
            const quadros = a.frames.length;
            await esperar(450); // mais de quatro leituras sem alterações
            assert.equal(a.frames.length, quadros, 'sem alterações ao log não há quadros novos');
            escrever(p.log, 'linha 1\nlinha 2\nlinha 3\n', 5);
            await esperar(250);
            assert.match(semCor(a.lastFrame()), /linha 3/, 'a linha nova aparece sozinha');
        } finally { a.unmount(); }
    } finally { p.limpar(); }
});

test('sem ficheiro só conta como uma leitura, com ou sem gancho, e o painel diz que está à espera', () => {
    const p = pasta();
    try {
        // R543: estes casos corriam só às vezes, e a contagem de ramos do V8 oscilava entre 16 e 18 sem o código mudar
        for (let i = 0; i < 3; i++) assert.deepEqual(lerConsola(p.log), []);
        assert.deepEqual(lerConsola(p.log, 5), []);
        let leituras = 0;
        const ler = criarLeitorDaConsola(p.log, 3, { aoLer: () => { leituras++; } });
        const semGancho = criarLeitorDaConsola(p.log);
        for (let i = 0; i < 3; i++) { assert.deepEqual(ler(), []); assert.deepEqual(semGancho(), []); }
        assert.equal(leituras, 1);
        assert.match(JSON.stringify(PainelConsola({ linhas: [], largura: 80, n: 3 })), /à espera de linhas/);
        assert.doesNotMatch(JSON.stringify(PainelConsola({ linhas: ['a'], largura: 80, n: 3 })), /à espera/);
    } finally { p.limpar(); }
});
