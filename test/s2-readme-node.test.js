'use strict';
// S2 (auditoria de seguimento, R437): o README pedia «Node.js 18 ou superior» e o `engines` exige 22. A versão que o README
// pede nos pré-requisitos tem de ser a mínima do `engines` da raiz e da `cli/`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const minimo = ficheiro => {
    const m = /^>=\s*(\d+)$/.exec(JSON.parse(fs.readFileSync(path.join(RAIZ, ficheiro), 'utf8')).engines.node.trim());
    assert.ok(m, `${ficheiro}: engines.node não tem a forma «>=N»`);
    return Number(m[1]);
};

test('S2: o README pede a mesma versão mínima do Node que o engines (raiz e cli/)', () => {
    const readme = fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8');
    const pedidas = [...readme.matchAll(/Node\.js\]\([^)]*\)\s+(\d+)\s+ou superior/g)].map(m => Number(m[1]));
    assert.equal(pedidas.length, 1, 'o README deve ter uma linha «[Node.js](…) N ou superior»');
    assert.equal(minimo('package.json'), minimo('cli/package.json'));
    assert.equal(pedidas[0], minimo('package.json'));
});

// Beta A2 (decisão 18, U8 da R440): o guia para outro aluno é o que um aluno da beta lê primeiro; pede o mesmo Node e leva-o pela CLI e pelo iA.
test('A2: o guia para outro aluno pede o Node do engines e leva pela CLI e pelo iA, sem configuração à mão', () => {
    const guia = fs.readFileSync(path.join(RAIZ, 'docs', 'OUTRO-ALUNO.md'), 'utf8');
    const pedidas = [...guia.matchAll(/Node\.js\]\([^)]*\)\s+(\d+)\s+ou superior/g)].map(m => Number(m[1]));
    assert.deepEqual(pedidas, [minimo('package.json')]);
    assert.match(guia, /npm run cli/);
    assert.match(guia, /\biA\b/);
    assert.doesNotMatch(guia, /PREENCHER/, 'o caminho principal já não é preencher o config.json à mão');
    assert.doesNotMatch(guia, /cd cli/, 'o npm install da raiz já instala a CLI');
});
