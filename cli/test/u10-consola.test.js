import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createElement as h } from 'react';

// R226 (U10, D239 a D241): a Consola no ecrã de estado: o fim do `agendador.log` em bruto, seguido em tempo real, sem pausa. A leitura só limpa escapes e controlos
// (o texto vem do site) e nunca escreve. Dados inventados, numa pasta temporária; nenhum log real é lido.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado, App } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { lerConsola } = await import('../src/consola.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const estado = ESTADOS_DEMO.find(e => e.id === 'espera');
const bruta = n => Array.from({ length: n }, (_, i) => `2026-12-01T14:02:${String(i % 60).padStart(2, '0')}.123Z [bruto] linha ${i}`);
const quadro = (consola, colunas = 100, linhas = 40) => semCor(render(h(EcraEstado, { estado, colunas, linhas, consola })).lastFrame());

function pasta() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-consola-'));
    return { dir, escrever: (nome, texto) => { const c = path.join(dir, nome); fs.writeFileSync(c, texto); return c; }, limpar: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('lerConsola: as últimas n linhas em bruto, sem escapes nem controlos, sem linhas vazias; sem ficheiro devolve vazio', () => {
    const p = pasta();
    try {
        const log = p.escrever('agendador.log', ['a1', '', '2026-12-01T10:00:00.000Z Agendador \u001B[2Jiniciado\u0007.\r', 'a3', 'a4'].join('\n'));
        assert.deepEqual(lerConsola(log, 3), ['2026-12-01T10:00:00.000Z Agendador iniciado.', 'a3', 'a4']);
        assert.deepEqual(lerConsola(path.join(p.dir, 'nao-existe.log'), 5), []);
        const antes = fs.statSync(log).mtimeMs;
        lerConsola(log, 3);
        assert.equal(fs.statSync(log).mtimeMs, antes, 'só lê');
    } finally { p.limpar(); }
});

test('lerConsola: não resume nem filtra por corrida (as linhas de corridas passadas também vêm)', () => {
    const p = pasta();
    try {
        const log = p.escrever('agendador.log', ['2026-12-01T09:00:00.000Z Lock do agendador adquirido. PID 111.', '2026-12-01T14:00:00.000Z Lock do agendador adquirido. PID 4242.'].join('\n'));
        assert.equal(lerConsola(log, 10).length, 2);
    } finally { p.limpar(); }
});

test('estado a 100×40: a Consola vem por baixo do Registo, com as últimas linhas em bruto', () => {
    const q = quadro(bruta(100));
    assert.ok(q.indexOf('Registo') >= 0 && q.indexOf('8 Consola') > q.indexOf('Registo'), 'Consola por baixo do Registo');
    assert.match(q, /\[bruto\] linha 99/);
    assert.match(q, /2026-12-01T14:02:\d\d\.123Z \[bruto\]/, 'a linha vem como o bot a escreveu, com a data completa');
    assert.doesNotMatch(q, /\[bruto\] linha 0\b/);
});

test('R568: sem lugar para os dois, o Registo fica e o título dele diz a tecla da Consola; a tecla 8 abre-a em todo o ecrã', () => {
    for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
        assert.match(quadro(bruta(100), colunas, linhas), /6 Registo ─+ 8 consola/);
        const aberta = semCor(render(h(EcraEstado, { estado, colunas, linhas, consola: bruta(100), foco: 8 })).lastFrame());
        assert.match(aberta, /8 Consola/);
        assert.match(aberta, /Z \[bruto\] linha 99/);
        assert.doesNotMatch(aberta, /Registo/);
    }
    assert.doesNotMatch(quadro(bruta(100)), /8 consola/, 'com as duas à vista não é preciso');
    assert.doesNotMatch(quadro(undefined, 100, 30), /8 consola/, 'sem consola não se promete');
});

test('sem linhas ainda: diz que espera, sem inventar nada; sem `consola` (--demo) o ecrã fica como estava', () => {
    assert.match(quadro([]), /à espera de linhas/);
    const sem = semCor(render(h(EcraEstado, { estado, colunas: 100, linhas: 40 })).lastFrame());
    assert.doesNotMatch(sem, /Consola/);
    assert.match(sem, /Registo/);
});

test('a app lê a consola ao vivo (~250 ms), só no estado, e nenhuma tecla a pausa', async () => {
    let linhas = bruta(3);
    let leituras = 0;
    const lerConsolaFalso = () => { leituras++; return [...linhas]; };
    const a = render(h(App, { lerConsola: lerConsolaFalso, intervaloConsolaMs: 100, semMovimento: true }));
    const quadroAtual = () => semCor(a.lastFrame());
    try {
        a.stdin.write('8'); await esperar(); // a 100×30 a Consola abre-se com a tecla dela
        assert.match(quadroAtual(), /linha 2/);
        linhas = bruta(6);
        await esperar(250);
        assert.match(quadroAtual(), /linha 5/, 'as linhas novas aparecem sozinhas');
        for (const tecla of ['p', ' ', 'l']) { a.stdin.write(tecla); await esperar(); }
        linhas = bruta(9);
        await esperar(250);
        assert.match(quadroAtual(), /linha 8/, 'não há pausa');
        a.stdin.write('?'); // a ajuda: a consola deixa de ser lida
        await esperar(150);
        const n = leituras;
        await esperar(350);
        assert.equal(leituras, n, 'fora do estado não se lê o log');
    } finally { a.unmount(); }
});

test('a app sem `lerConsola` (--demo) não mostra a Consola', async () => {
    const a = render(h(App, { semMovimento: true }));
    try { assert.doesNotMatch(semCor(a.lastFrame()), /Consola/); } finally { a.unmount(); }
});

test('entrada: a entrada passa Ã  app `lerConsola` sobre o registo pedido (--registo); com --demo não recebe', async () => {
    const { EventEmitter } = await import('node:events');
    const { executar } = await import('../src/entrada.js');
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async argv => {
        const props = [];
        await executar({
            argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerReais: () => ({ id: 'real' }),
            renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }), criarElementoDaApp: p => { props.push(p); return null; }
        });
        return props[0];
    };
    const p = pasta();
    try {
        const log = p.escrever('meu.log', 'x1\nx2\n');
        const real = await correr(['--registo', log]);
        assert.equal(typeof real.lerConsola, 'function');
        assert.deepEqual(real.lerConsola(), ['x1', 'x2']);
        assert.equal((await correr(['--demo'])).lerConsola, undefined);
    } finally { p.limpar(); }
});
