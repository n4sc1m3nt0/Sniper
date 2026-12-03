import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { BarraProgresso } = await import('../src/componentes.js');
const entrada = await import('../src/entrada.js');
const { executar } = entrada;

const VERDE = '\u001B[38;2;169;216;160m━';
const LILAS = '\u001B[38;2;185;180;242m━';

test('D154: já não há modo em fluxo (o JetBrains deixou de ser suportado)', () => {
    assert.equal('emFluxo' in entrada, false);
});
