'use strict';
// Ronda 277 (D271, aceite pelo dono com `ok`): `prontidao.estado.json` é um resultado local que muda a cada medida (P5c).
// A policy do chicla e o .gitignore cobrem-no, para nunca entrar numa entrega nem no git.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { NOME_DO_FICHEIRO } = require('../src/prontidaoEstado');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora o ficheiro das medidas da prontidão', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes(NOME_DO_FICHEIRO), `falta a linha ${NOME_DO_FICHEIRO}`);
});

test('a chicla.policy.json cobre o ficheiro das medidas (fora de qualquer zip de entrega)', () => {
    const policy = JSON.parse(fs.readFileSync(path.join(RAIZ, 'chicla.policy.json'), 'utf8'));
    assert.ok(policy.names.includes(NOME_DO_FICHEIRO), `falta ${NOME_DO_FICHEIRO} em names`);
});

test('o ficheiro das medidas não está na árvore a entregar', () => {
    assert.equal(fs.existsSync(path.join(RAIZ, NOME_DO_FICHEIRO)), false);
});
