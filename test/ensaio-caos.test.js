'use strict';
// Ronda 65: o `ensaio-caos` não pode ficar pendurado se o mock morrer antes de ficar disponível
// (o `close` do processo já tinha passado quando o `finally` o ia esperar). Sem rede, sem browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { main } = require('../src/ensaioCaos');

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ensaio-caos-teste-'));
test.after(() => fs.rmSync(pasta, { recursive: true, force: true }));

/** Corre `main` com um «mock» à medida e devolve o erro, ou diz que ficou pendurado. */
async function correrComMock(codigoDoMock, limiteMs = 8000) {
    const script = path.join(pasta, `mock-${Math.random().toString(36).slice(2)}.js`);
    fs.writeFileSync(script, codigoDoMock);
    let temporizador;
    const limite = new Promise(resolve => { temporizador = setTimeout(() => resolve('pendurado'), limiteMs); });
    try {
        return await Promise.race([main({ servidorMock: script }).then(() => 'resolveu', erro => erro), limite]);
    } finally {
        clearTimeout(temporizador);
    }
}

test('mock que morre logo ao arrancar: falha com a mensagem certa e não fica pendurado', { timeout: 20000 }, async () => {
    const r = await correrComMock('process.exit(1);');
    assert.notEqual(r, 'pendurado', 'o ensaio ficou à espera de um «close» que já tinha passado');
    assert.ok(r instanceof Error, 'devia falhar');
    assert.match(r.message, /terminou antes de ficar disponível/);
});

test('mock que morre logo ao arrancar com erro escrito: também não fica pendurado', { timeout: 20000 }, async () => {
    const r = await correrComMock('console.error("falhei"); process.exit(2);');
    assert.notEqual(r, 'pendurado');
    assert.ok(r instanceof Error);
});
