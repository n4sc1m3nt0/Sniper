const test = require('node:test');
const assert = require('node:assert/strict');

// R527: os testes do `npm run testers` abriam rascunhos no Mail do dono a cada `npm run check`, porque dois testes aprovavam um tester
// sem trocar a função que abre o email. Dentro de um teste (node --test), a função verdadeira recusa: um teste que se esqueça de a
// trocar fica vermelho em vez de abrir janelas no Mac. O caminho usado não existe, por isso nem sem a guarda abriria nada.
const T = require('../scripts/testers.js');

test('527: dentro de um teste, abrir um URL a sério recusa em vez de abrir o Mail', () => {
    assert.equal(typeof T.abrirDeVerdade, 'function');
    assert.throws(() => T.abrirDeVerdade('/caminho/que/nao/existe/sniper-r527'), /dentro de um teste/);
});

test('527: aprovar sem trocar a função de abrir, dentro de um teste, falha em vez de abrir o rascunho', async () => {
    const correr = () => ({ status: 0, stdout: JSON.stringify([{ results: [{ email: 'a@exemplo.invalid', estado: 'pendente' }] }]), stderr: '' });
    await assert.rejects(T.correrComando(['aprovar', 'a@exemplo.invalid'], { correr: /** @type {any} */ (correr), log: () => {} }), /dentro de um teste/);
});
