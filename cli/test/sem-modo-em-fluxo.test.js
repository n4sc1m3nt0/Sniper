import { test } from 'node:test';
import assert from 'node:assert/strict';

const entrada = await import('../src/entrada.js');

test('D154: já não há modo em fluxo (o JetBrains deixou de ser suportado)', () => {
    assert.equal('emFluxo' in entrada, false);
});
