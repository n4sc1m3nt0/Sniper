'use strict';
// Ronda 277 (D271, aceite pelo dono com `ok`): `prontidao.estado.json` é um resultado local que muda a cada medida (P5c).
// O .gitignore cobre-no, para nunca entrar numa entrega nem no git.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { seguidosPeloGit } = require('./ajudas/git');
const { NOME_DO_FICHEIRO } = require('../src/prontidaoEstado');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora o ficheiro das medidas da prontidão', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes(NOME_DO_FICHEIRO), `falta a linha ${NOME_DO_FICHEIRO}`);
});


test('o ficheiro das medidas não está no git', () => {
    assert.deepEqual(seguidosPeloGit(NOME_DO_FICHEIRO), [], 'o git não pode seguir isto'); // R483: a pasta de trabalho do dono tem-no, o git não
});
