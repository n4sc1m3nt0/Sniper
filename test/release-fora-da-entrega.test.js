'use strict';
// Ronda 269 (D264, aceite pelo dono com `ok`): o `scripts/preparar-release.js` escreve as saídas descartáveis (zip, `.sha256`, `latest.json`, `NOTAS.md`) em `release/`.
// O .gitignore cobre essa pasta, para uma corrida local nunca entrar numa entrega nem no git.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { seguidosPeloGit } = require('./ajudas/git');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora a pasta release/', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes('release/'), 'falta a linha release/');
});


test('nenhuma saída de release está no git', () => {
    assert.deepEqual(seguidosPeloGit('release'), [], 'o git não pode seguir isto'); // R483: a pasta de trabalho do dono tem-no, o git não
});
