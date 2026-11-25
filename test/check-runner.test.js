const test = require('node:test');
const assert = require('node:assert/strict');
const { executar, ficheirosDeCodigo } = require('../scripts/check');
const { etapas } = require('../scripts/check');

test('check inclui a verificação JSDoc/TypeScript', () => {
    const etapa = etapas().find(e => e.nome === 'Tipos JSDoc');
    assert.deepEqual(etapa, { nome: 'Tipos JSDoc', comando: process.execPath, args: ['node_modules/typescript/bin/tsc', '--noEmit'] });
});

test('check executa as etapas pela ordem definida e pára na primeira falha', () => {
    const chamadas = [];
    const status = executar([
        { nome: 'um', comando: 'node', args: ['a'] },
        { nome: 'dois', comando: 'node', args: ['b'] },
        { nome: 'três', comando: 'node', args: ['c'] }
    ], /** @type {any} */ ((_comando, args) => {
        chamadas.push(args[0]);
        return { status: args[0] === 'b' ? 7 : 0 };
    }));
    assert.equal(status, 7);
    assert.deepEqual(chamadas, ['a', 'b']);
});

test('a verificação de sintaxe ignora artefactos e inclui código do projeto', () => {
    const caminhos = ficheirosDeCodigo().map(f => f.replaceAll('\\', '/'));
    assert.ok(caminhos.some(f => f.endsWith('/mock/servidor.js')));
    assert.ok(caminhos.some(f => f.endsWith('/scripts/check.js')));
    assert.ok(caminhos.every(f => !f.includes('/outputs/') && !f.includes('/node_modules/')));
});
