'use strict';
// Ronda 197 (D210, aceite pelo dono): os retratos da plataforma (P1) têm dados pessoais e ficam em `retratos/`,
// que o .gitignore cobre. Nada se escreve numa pasta que o .gitignore não cubra.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { seguidosPeloGit } = require('./ajudas/git');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora a pasta retratos/', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes('retratos/'), 'falta a linha retratos/');
});


test('nenhum retrato real está no git', () => {
    assert.deepEqual(seguidosPeloGit('retratos'), [], 'o git não pode seguir isto'); // R483: a pasta de trabalho do dono tem-no, o git não
});
