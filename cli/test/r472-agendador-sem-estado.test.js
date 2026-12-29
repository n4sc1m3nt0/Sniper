import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';

// Decisão 2 (R471, aceite com `ok`): no Mac do dono corria um agendador de uma versão antiga, arrancado antes do update, que escrevia o
// `agendador.log` mas não deixava o `agendador.estado.json` legível. A CLI dizia «SEM DADOS» e «sem corrida em curso» enquanto a Consola, logo por
// baixo, mostrava as linhas dele a chegar: o ecrã contradizia-se. Agora, sem estado mas com um agendador vivo (o lock com um PID a correr, ou o
// log escrito há menos de 2 minutos), o ecrã diz que há um agendador a correr sem estado e que deve ser parado e arrancado de novo.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { estadoReal, lerDadosReais, REGISTO_VIVO_MS } = await import('../src/dados-reais.js');
const { EcraEstado } = await import('../src/app.js');

const AGORA = new Date('2026-12-14T18:26:40.000Z');
const linha = (msAntes, texto = 'Faltam 90273.0 minutos. A verificar de novo em 30s...') => `${new Date(AGORA.getTime() - msAntes).toISOString()} ${texto}`;
const semCor = s => s.replace(/\x1b\[[0-9;]*m/g, '');
const vivas = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓']);

test('472: sem estado e com o log escrito há pouco: «agendador a correr sem estado», e o registo mostra as linhas em vez de «sem corrida em curso»', () => {
    const e = estadoReal({ agendador: null, registo: [linha(38_000), linha(8_000)], agora: AGORA, fuso: 'UTC' });
    assert.equal(e.selo.texto, 'SEM ESTADO');
    assert.equal(e.titulo, 'Há um agendador a correr sem estado');
    assert.match(e.subtitulo, /versão antiga/);
    assert.match(e.subtitulo, /Para-o e arranca-o de novo/);
    assert.equal(e.botACorrer, true);
    assert.deepEqual(e.registo.map(r => r.texto), ['Faltam 90273.0 minutos. A verificar de novo em 30s...', 'Faltam 90273.0 minutos. A verificar de novo em 30s...']);
    assert.ok(!e.registo.some(r => r.texto === 'sem corrida em curso'));
});

test('472: sem estado e com o lock de um agendador vivo: diz o PID, mesmo sem log', () => {
    const e = estadoReal({ agendador: null, registo: [], agora: AGORA, agendadorVivo: { ativo: true, pid: 25271 } });
    assert.equal(e.selo.texto, 'SEM ESTADO');
    assert.match(e.subtitulo, /PID 25271/);
    assert.equal(e.botACorrer, true);
});

test('472: sem estado, log antigo e sem lock vivo: continua «SEM DADOS» e «sem corrida em curso», como antes', () => {
    for (const registo of [[], [linha(REGISTO_VIVO_MS + 1000)], ['linha sem data']]) {
        const e = estadoReal({ agendador: null, registo, agora: AGORA, agendadorVivo: { ativo: false } });
        assert.equal(e.selo.texto, 'SEM DADOS', JSON.stringify(registo));
        assert.equal(e.botACorrer, false);
        assert.deepEqual(e.registo.map(r => r.texto), ['sem corrida em curso']);
    }
    assert.equal(REGISTO_VIVO_MS, 2 * 60_000);
    const noLimite = estadoReal({ agendador: null, registo: [linha(REGISTO_VIVO_MS - 1000)], agora: AGORA });
    assert.equal(noLimite.selo.texto, 'SEM ESTADO');
    const fimSemData = estadoReal({ agendador: null, registo: [linha(8_000), 'uma linha do inscrever sem data'], agora: AGORA });
    assert.equal(fimSemData.selo.texto, 'SEM ESTADO', 'conta a última linha COM data');
});

test('472: um log com data no futuro (relógio mexido) não conta como vivo', () => {
    const e = estadoReal({ agendador: null, registo: [linha(-10 * 60_000)], agora: AGORA });
    assert.equal(e.selo.texto, 'SEM DADOS');
});

test('472: lerDadosReais lê o lock (só lê) e o fim do log de uma pasta sem estado', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'sniper-r472-'));
    try {
        const caminhoAgendador = join(pasta, 'agendador.estado.json');
        const caminhoRegisto = join(pasta, 'agendador.log');
        const caminhoLock = join(pasta, 'agendador.lock');
        const ler = () => lerDadosReais({ caminhoAgendador, caminhoRegisto, caminhoLock, agora: AGORA, fuso: 'UTC' });
        assert.equal(ler().selo.texto, 'SEM DADOS', 'pasta vazia');
        writeFileSync(caminhoRegisto, `${linha(20_000)}\n`);
        assert.equal(ler().selo.texto, 'SEM ESTADO', 'log recente');
        writeFileSync(caminhoRegisto, `${linha(60 * 60_000)}\n`);
        assert.equal(ler().selo.texto, 'SEM DADOS', 'log antigo');
        writeFileSync(caminhoLock, `${JSON.stringify({ pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'x' })}\n`);
        const comLock = ler();
        assert.equal(comLock.selo.texto, 'SEM ESTADO', 'lock vivo');
        assert.match(comLock.subtitulo, new RegExp(`PID ${process.pid}`));
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});

test('472: no ecrã, o estado sem estado não diz «sem corrida em curso» e sabe que o bot continua', () => {
    const estado = estadoReal({ agendador: null, registo: [linha(8_000)], agora: AGORA, fuso: 'UTC' });
    const q = semCor(render(h(EcraEstado, { estado, vivas, colunas: 120, linhas: 34, consola: [linha(8_000)] })).lastFrame());
    assert.match(q, /Há um agendador a correr sem estado/);
    assert.doesNotMatch(q, /sem corrida em curso/);
    assert.doesNotMatch(q, /Ainda não há dados/);
    assert.equal(estado.botACorrer, true, 'é o que o pedido de saída diz (R569)');
});
