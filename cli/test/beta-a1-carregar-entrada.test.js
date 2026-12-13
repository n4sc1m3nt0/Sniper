// Beta A1 (U1, R440): sem as dependências da cli/, a CLI explica o que fazer em vez de mostrar o rasto de pilha.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarEntrada, MENSAGEM_SEM_DEPENDENCIAS } from '../src/carregar-entrada.js';

test('A1: com as dependências, devolve o executar da entrada e não escreve nada', async () => {
    const escrito = [];
    const executar = () => 0;
    assert.equal(await carregarEntrada({ importar: async () => ({ executar }), escrever: t => escrito.push(t) }), executar);
    assert.deepEqual(escrito, []);
});

test('A1: sem as dependências (ERR_MODULE_NOT_FOUND), escreve o que correr e devolve null', async () => {
    const escrito = [];
    const erro = Object.assign(new Error("Cannot find package 'react'"), { code: 'ERR_MODULE_NOT_FOUND' });
    assert.equal(await carregarEntrada({ importar: async () => { throw erro; }, escrever: t => escrito.push(t) }), null);
    assert.deepEqual(escrito, [MENSAGEM_SEM_DEPENDENCIAS]);
    assert.match(MENSAGEM_SEM_DEPENDENCIAS, /npm install/);
});

test('A1: outro erro não se esconde', async () => {
    await assert.rejects(carregarEntrada({ importar: async () => { throw new SyntaxError('x'); }, escrever: () => {} }), SyntaxError);
});
