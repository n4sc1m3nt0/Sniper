'use strict';
// Ronda 197 (D210, aceite pelo dono): os retratos da plataforma (P1) têm dados pessoais e ficam em `retratos/`,
// que a policy do chicla e o .gitignore cobrem. Nada se escreve numa pasta que a policy não cubra.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');

test('o .gitignore ignora a pasta retratos/', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes('retratos/'), 'falta a linha retratos/');
});

test('a chicla.policy.json cobre retratos/ (fora de qualquer zip de entrega)', () => {
    const policy = JSON.parse(fs.readFileSync(path.join(RAIZ, 'chicla.policy.json'), 'utf8'));
    assert.ok(policy.paths.includes('retratos/'), 'falta retratos/ em paths');
});

test('nenhum retrato real está na árvore a entregar', () => {
    assert.equal(fs.existsSync(path.join(RAIZ, 'retratos')), false, 'a pasta retratos/ não pode estar no projeto entregue');
});
