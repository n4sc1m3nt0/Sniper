'use strict';
// Ronda 291 (D285, aceite pelo dono com `ok`): o `.ics` pessoal do utilizador (P2c-2b) tem a agenda dele e vive em `calendarios/`, que a policy do chicla
// e o .gitignore cobrem, para nunca entrar no git nem numa entrega. Nada se lê de uma pasta que a policy não cubra.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora a pasta calendarios/', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes('calendarios/'), 'falta a linha calendarios/');
});

test('a chicla.policy.json cobre calendarios/ (fora de qualquer zip de entrega)', () => {
    const policy = JSON.parse(fs.readFileSync(path.join(RAIZ, 'chicla.policy.json'), 'utf8'));
    assert.ok(policy.paths.includes('calendarios/'), 'falta calendarios/ em paths');
});

test('nenhum calendário real está na árvore a entregar', () => {
    assert.equal(fs.existsSync(path.join(RAIZ, 'calendarios')), false, 'a pasta calendarios/ não pode estar no projeto entregue');
});
