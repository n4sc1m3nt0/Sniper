import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { Text, useInput } from 'ink';

// R312 (U12b, D268): o Ink descarta as sequências de rato (SGR) antes do `useInput`; aqui prova-se, com o Ink a sério e um stdin
// de teste, que a app as recebe MESMO ASSIM, sem que alguma vire teclas, e que as teclas de sempre continuam a chegar.
// Coordenadas inventadas.
process.env.FORCE_COLOR = '3';
const { render, cleanup } = await import('ink-testing-library');
const { ligarFonteDoRato } = await import('../src/fonte-do-rato.js');
const { App } = await import('../src/app.js');

const seq = (b, x, y, fim = 'M') => `\u001B[<${b};${x};${y}${fim}`;
const esperar = (ms = 30) => new Promise(resolver => setTimeout(resolver, ms));

/** Um ecrã mínimo que regista as teclas que o `useInput` recebe. */
function sonda(teclas) {
    return function Sonda() {
        useInput((tecla, chave) => { teclas.push({ tecla, escape: chave.escape }); });
        return h(Text, null, 'sonda');
    };
}

/** Liga a fonte ao stdin ANTES do primeiro toque (como faz a entrada) e devolve o que chegou. */
function montar() {
    const teclas = [];
    const eventos = [];
    const instancia = render(h(sonda(teclas)));
    const fonte = ligarFonteDoRato(instancia.stdin);
    fonte.ouvir(evento => eventos.push(evento));
    return { instancia, fonte, teclas, eventos };
}

test('um clique chega à app como evento e não chega ao useInput como teclas', async () => {
    const { instancia, teclas, eventos } = montar();
    instancia.stdin.write(seq(0, 12, 7));
    await esperar();
    assert.deepEqual(eventos, [{ tipo: 'carrega', botao: 'esquerdo', x: 12, y: 7, shift: false, alt: false, ctrl: false }]);
    assert.deepEqual(teclas, [], 'nenhuma tecla vinda do rato');
    cleanup();
});

test('carregar e largar são dois eventos, pela ordem; a roda também chega', async () => {
    const { instancia, eventos } = montar();
    instancia.stdin.write(seq(0, 3, 4) + seq(0, 3, 4, 'm'));
    instancia.stdin.write(seq(65, 3, 5));
    await esperar();
    assert.deepEqual(eventos.map(e => e.tipo === 'roda' ? `roda ${e.direcao}` : e.tipo), ['carrega', 'solta', 'roda baixo']);
    cleanup();
});

test('as teclas de sempre continuam a chegar ao useInput', async () => {
    const { instancia, teclas, eventos } = montar();
    instancia.stdin.write('a');
    await esperar();
    assert.deepEqual(teclas.map(t => t.tecla), ['a']);
    assert.deepEqual(eventos, []);
    cleanup();
});

test('uma tecla colada a um clique no mesmo bloco: o evento e a tecla, cada um no seu sítio', async () => {
    const { instancia, teclas, eventos } = montar();
    instancia.stdin.write(`x${seq(0, 9, 9)}y`);
    await esperar();
    assert.equal(eventos.length, 1);
    assert.equal(teclas.map(t => t.tecla).join(''), 'xy', 'o que não era rato fica na ordem e sem lixo do rato');
    cleanup();
});

test('uma sequência cortada em dois blocos dá um só evento e nenhuma tecla', async () => {
    const { instancia, teclas, eventos } = montar();
    instancia.stdin.write('\u001B[<0;1');
    instancia.stdin.write('4;8M');
    await esperar();
    assert.equal(eventos.length, 1);
    assert.deepEqual([eventos[0].x, eventos[0].y], [14, 8]);
    assert.deepEqual(teclas, []);
    cleanup();
});

test('o Esc sozinho continua a ser uma tecla (nunca se engole à espera de um rato)', async () => {
    const { instancia, teclas, eventos } = montar();
    instancia.stdin.write('\u001B');
    await esperar(200);
    assert.equal(teclas.length, 1);
    assert.equal(teclas[0].escape, true);
    assert.deepEqual(eventos, []);
    cleanup();
});

test('uma sequência que parece rato mas é inválida não dá evento nem teclas', async () => {
    const { instancia, teclas, eventos } = montar();
    instancia.stdin.write(seq(0, 0, 0));
    await esperar();
    assert.deepEqual(eventos, []);
    assert.deepEqual(teclas, []);
    cleanup();
});

test('deixar de ouvir para os eventos; desfazer devolve o stdin como estava', async () => {
    const instancia = render(h(sonda([])));
    const lerAntes = instancia.stdin.read;
    const fonte = ligarFonteDoRato(instancia.stdin);
    assert.notEqual(instancia.stdin.read, lerAntes, 'a fonte toma a leitura');
    const eventos = [];
    const deixar = fonte.ouvir(evento => eventos.push(evento));
    instancia.stdin.write(seq(0, 1, 1));
    await esperar();
    deixar();
    instancia.stdin.write(seq(0, 2, 2));
    await esperar();
    assert.equal(eventos.length, 1, 'depois de deixar de ouvir nada chega');
    fonte.desfazer();
    assert.equal(instancia.stdin.read, lerAntes, 'a leitura original volta');
    cleanup();
});

test('um ouvinte que rebenta não derruba a entrada nem os outros ouvintes', async () => {
    const { instancia, fonte, teclas, eventos } = montar();
    fonte.ouvir(() => { throw new Error('de propósito'); });
    instancia.stdin.write(seq(0, 5, 5));
    instancia.stdin.write('b');
    await esperar();
    assert.equal(eventos.length, 1);
    assert.deepEqual(teclas.map(t => t.tecla), ['b']);
    cleanup();
});

test('a App recebe os eventos pelo `rato.ouvir` e deixa de ouvir ao desmontar', async () => {
    const recebidos = [];
    let ouvintes = 0;
    let aOuvir = null;
    const rato = {
        ligar: () => {},
        desligar: () => {},
        ouvir: fn => { ouvintes += 1; aOuvir = fn; return () => { ouvintes -= 1; }; }
    };
    const instancia = render(h(App, { rato, aoRato: evento => recebidos.push(evento) }));
    await esperar();
    assert.equal(ouvintes, 1, 'a App ouve enquanto o rato está ligado');
    aOuvir({ tipo: 'carrega', botao: 'esquerdo', x: 2, y: 3, shift: false, alt: false, ctrl: false });
    assert.equal(recebidos.length, 1);
    assert.equal(recebidos[0].x, 2);
    instancia.unmount();
    await esperar();
    assert.equal(ouvintes, 0, 'desmontar deixa de ouvir');
    cleanup();
});

test('a leitura devolve só o que não é rato, sem depender de o Ink o descartar depois', () => {
    // Um stdin solto (sem Ink): a garantia é da fonte, não da versão do Ink que está por baixo.
    const blocos = [`x${seq(0, 9, 9)}y`, seq(64, 1, 1), '\u001B[<0;1', '4;8Mz', 'sem rato'];
    const stdin = { read: () => blocos.shift() ?? null };
    const fonte = ligarFonteDoRato(stdin);
    const eventos = [];
    fonte.ouvir(evento => eventos.push(evento));
    assert.equal(stdin.read(), 'xy');
    assert.equal(stdin.read(), '', 'um bloco só de rato não deixa nada');
    assert.equal(stdin.read(), '', 'a primeira metade fica guardada');
    assert.equal(stdin.read(), 'z', 'a segunda metade completa-a e o resto passa');
    assert.equal(stdin.read(), 'sem rato');
    assert.equal(stdin.read(), null, 'sem mais entrada vem null, como no stdin a sério');
    assert.equal(eventos.length, 3);
    fonte.desfazer();
});

test('um bloco em Buffer também se lê', () => {
    const stdin = { read: () => Buffer.from(`a${seq(0, 2, 2)}`) };
    const fonte = ligarFonteDoRato(stdin);
    const eventos = [];
    fonte.ouvir(evento => eventos.push(evento));
    assert.equal(stdin.read(), 'a');
    assert.equal(eventos.length, 1);
    fonte.desfazer();
});
