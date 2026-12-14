'use strict';
// Ronda 291 (D285, aceite pelo dono com `ok`): o `.ics` pessoal do utilizador (P2c-2b) tem a agenda dele e vive em `calendarios/`, que o .gitignore
// cobre, para nunca entrar no git nem numa entrega. Nada se lê de uma pasta que o .gitignore não cubra.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { seguidosPeloGit } = require('./ajudas/git');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora a pasta calendarios/', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes('calendarios/'), 'falta a linha calendarios/');
});


test('nenhum calendário real está no git', () => {
    assert.deepEqual(seguidosPeloGit('calendarios'), [], 'o git não pode seguir isto'); // R483: a pasta de trabalho do dono tem-no, o git não
});
