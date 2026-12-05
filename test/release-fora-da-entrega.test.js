'use strict';
// Ronda 269 (D264, aceite pelo dono com `ok`): o `scripts/preparar-release.js` escreve as saídas descartáveis (zip, `.sha256`, `latest.json`, `NOTAS.md`) em `release/`.
// A policy do chicla e o .gitignore cobrem essa pasta, para uma corrida local nunca entrar numa entrega nem no git.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora a pasta release/', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes('release/'), 'falta a linha release/');
});

test('a chicla.policy.json cobre release/ (fora de qualquer zip de entrega)', () => {
    const policy = JSON.parse(fs.readFileSync(path.join(RAIZ, 'chicla.policy.json'), 'utf8'));
    assert.ok(policy.paths.includes('release/'), 'falta release/ em paths');
});

test('nenhuma saída de release está na árvore a entregar', () => {
    assert.equal(fs.existsSync(path.join(RAIZ, 'release')), false, 'a pasta release/ não pode estar no projeto entregue');
});
