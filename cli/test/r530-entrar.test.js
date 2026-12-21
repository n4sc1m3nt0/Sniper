import { test } from 'node:test';
import assert from 'node:assert/strict';

// R530: `sniper entrar [--canal beta|nightly]` liga este computador à conta de beta tester (scripts/entrar.js, scripts/ligar.js). Corre
// fora da CLI, como o `sniper atualizar`: a entrada só o reconhece e passa-o ao script. Aqui o script é falso.
const { lerArgumentos, executar } = await import('../src/entrada.js');
const { textoDeAjudaDaLinha } = await import('../src/ajuda-da-linha.js');

test('530: sniper entrar e sniper entrar --canal nightly chegam ao script; outras opções não', async () => {
    assert.deepEqual(lerArgumentos(['entrar']).entrar, []);
    assert.deepEqual(lerArgumentos(['entrar', '--canal', 'nightly']).entrar, ['--canal', 'nightly']);
    assert.equal(lerArgumentos([]).entrar, null);
    for (const mau of [['entrar', '--chave', 'x'], ['entrar', '--canal', 'alpha'], ['entrar', '--canal']]) assert.match(String(lerArgumentos(mau).erro), /entrar/, mau.join(' '));
    /** @type {string[][]} */
    const chamados = [];
    assert.equal(await executar({ argv: ['entrar', '--canal', 'nightly'], correrEntrar: (/** @type {string[]} */ a) => { chamados.push(a); return 0; } }), 0);
    assert.deepEqual(chamados, [['--canal', 'nightly']]);
});

test('530: a ajuda fala do sniper entrar', () => {
    assert.match(textoDeAjudaDaLinha('darwin'), /sniper entrar .*liga este computador/);
});
