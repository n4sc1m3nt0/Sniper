import { test } from 'node:test';
import assert from 'node:assert/strict';

const { profundidadeDeCor, opcoesDeCor, valorDeForcarCor } = await import('../src/tema.js');

test('profundidadeDeCor: a ordem é opção, NO_COLOR, FORCE_COLOR, COLORTERM e Windows Terminal, TERM', () => {
    const casos = [
        [{ COLORTERM: 'truecolor', TERM: 'xterm-256color' }, undefined, 24],
        [{ COLORTERM: '24bit' }, undefined, 24],
        [{ TERM: 'xterm-256color' }, undefined, 8],
        [{ TERM: 'xterm' }, undefined, 4],
        [{}, undefined, 4],
        [{ TERM: 'dumb' }, undefined, 0],
        [{ WT_SESSION: 'abc' }, undefined, 24],
        [{ NO_COLOR: '1', COLORTERM: 'truecolor' }, undefined, 0],
        [{ NO_COLOR: '', COLORTERM: 'truecolor' }, undefined, 24],
        [{ FORCE_COLOR: '2', COLORTERM: 'truecolor' }, undefined, 8],
        [{ FORCE_COLOR: '0' }, undefined, 0],
        [{ FORCE_COLOR: '3', TERM: 'xterm' }, undefined, 24],
        [{ NO_COLOR: '1', FORCE_COLOR: '3' }, undefined, 0],
        [{ TERM: 'xterm-256color' }, '24', 24],
        [{ COLORTERM: 'truecolor', NO_COLOR: '1' }, '256', 8],
        [{ COLORTERM: 'truecolor' }, '16', 4],
        [{ COLORTERM: 'truecolor' }, '0', 0]
    ];
    for (const [env, opcao, esperado] of casos) {
        assert.equal(profundidadeDeCor({ env, cores: opcao }), esperado, `${JSON.stringify(env)} cores=${opcao}`);
    }
});

test('opcoesDeCor: lê só --cores, sem importar o Ink; valores a mais ou a menos ficam para a validação (--tema já não existe, D182)', () => {
    assert.deepEqual(opcoesDeCor(['--cores', '256']), { cores: '256' });
    assert.deepEqual(opcoesDeCor(['--tema', 'claro', '--cores', '24']), { cores: '24' });
    assert.deepEqual(opcoesDeCor(['--estado', 'a.json']), { cores: undefined });
    assert.deepEqual(opcoesDeCor(['--cores']), { cores: undefined });
    assert.deepEqual(opcoesDeCor(['--cores', '--estado']), { cores: undefined });
});

test('valorDeForcarCor: a profundidade escolhida alinha o chalk do Ink com a profundidade escolhida', () => {
    assert.deepEqual([24, 8, 4, 0].map(valorDeForcarCor), ['3', '2', '1', '0']);
});
