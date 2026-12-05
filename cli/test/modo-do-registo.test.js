import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { modoDoRegisto, lerModoDoRegisto, etiquetaDoModo } from '../src/modo-do-registo.js';
import { modoEscolhido } from '../src/entrada.js';

// Linhas inventadas, com o formato de src/inscrever.js; nenhum registo real é lido.
const SIM = '[2026-11-28T10:00:00.000Z] Início da execução. Modo: SIMULAÇÃO (nada é gravado).';
const REAL = '[2026-11-28T11:00:00.000Z] Início da execução. Modo: GRAVAÇÃO REAL.';
const OUTRA = '[2026-11-28T10:00:01.000Z] UC Álgebra: turma TP1 escolhida.';

test('registo: a linha de arranque dá o modo', () => {
    assert.equal(modoDoRegisto(`${SIM}\n${OUTRA}`), 'simulacao');
    assert.equal(modoDoRegisto(`${REAL}\n${OUTRA}`), 'gravacao');
});

test('registo: vale a última linha de arranque', () => {
    assert.equal(modoDoRegisto(`${SIM}\n${OUTRA}\n${REAL}\n${OUTRA}`), 'gravacao');
    assert.equal(modoDoRegisto(`${REAL}\n${OUTRA}\n${SIM}`), 'simulacao');
});

test('registo: sem linha de arranque, ou com texto parecido, não há modo', () => {
    assert.equal(modoDoRegisto(''), null);
    assert.equal(modoDoRegisto(OUTRA), null);
    assert.equal(modoDoRegisto('Modo: GRAVAÇÃO REAL'), null); // não é a linha do bot
    assert.equal(modoDoRegisto('Início da execução. Modo: talvez'), null);
});

test('registo: ficheiro em falta dá null, e só o fim é lido', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-modo-'));
    try {
        assert.equal(lerModoDoRegisto(path.join(pasta, 'nao-existe.log')), null);
        const f = path.join(pasta, 'a.log');
        fs.writeFileSync(f, `${REAL}\n${OUTRA}\n`);
        assert.equal(lerModoDoRegisto(f), 'gravacao');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('modo escolhido: --modo só manda com --demo (D261)', () => {
    assert.equal(modoEscolhido({ modo: 'simulacao', demo: true, env: { DRY_RUN: 'false' }, doRegisto: 'gravacao' }), 'simulacao');
    assert.equal(modoEscolhido({ modo: 'gravacao', demo: true, env: {}, doRegisto: 'simulacao' }), 'gravacao');
    assert.equal(modoEscolhido({ modo: 'simulacao', env: { DRY_RUN: 'false' }, doRegisto: 'gravacao' }), 'gravacao', 'com dados reais o --modo é ignorado');
});

test('modo escolhido: na dúvida mostra GRAVAÇÃO REAL, nunca esconde uma gravação', () => {
    assert.equal(modoEscolhido({ env: {}, doRegisto: 'gravacao' }), 'gravacao');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'false' }, doRegisto: 'simulacao' }), 'gravacao');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'false' }, doRegisto: null }), 'gravacao');
});

test('modo escolhido: simulação só quando nada diz o contrário', () => {
    assert.equal(modoEscolhido({ env: {}, doRegisto: null }), 'simulacao');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'true' }, doRegisto: 'simulacao' }), 'simulacao');
    assert.equal(modoEscolhido({ env: { DRY_RUN: 'talvez' }, doRegisto: undefined }), 'simulacao');
});

test('etiqueta do modo: simulação e gravação real, nunca outra coisa', () => {
    assert.deepEqual({ ...etiquetaDoModo('simulacao') }, { texto: 'SIMULAÇÃO', rotulo: 'simulação' });
    assert.deepEqual({ ...etiquetaDoModo('gravacao') }, { texto: 'GRAVAÇÃO REAL', rotulo: 'gravação real' });
    for (const invalido of ['talvez', undefined, null, '', 'toString', '__proto__']) {
        assert.throws(() => etiquetaDoModo(invalido), /modo desconhecido/, String(invalido));
    }
});
