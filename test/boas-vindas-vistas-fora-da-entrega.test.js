'use strict';
// C5.5h (AC-U5, D376, aceite pelo dono com `ok` na R371 e outra vez na R403): o ficheiro «já vi as boas-vindas» é do computador de quem
// usa a CLI. A policy do chicla e o .gitignore cobrem-no, para nunca entrar numa entrega nem no git.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const NOME_DO_FICHEIRO = 'boas-vindas.vistas';

test('o .gitignore ignora o ficheiro das boas-vindas vistas', () => {
    const linhas = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
    assert.ok(linhas.includes(NOME_DO_FICHEIRO), `falta a linha ${NOME_DO_FICHEIRO}`);
});

test('a chicla.policy.json cobre o ficheiro das boas-vindas vistas (fora de qualquer zip de entrega)', () => {
    const policy = JSON.parse(fs.readFileSync(path.join(RAIZ, 'chicla.policy.json'), 'utf8'));
    assert.ok(policy.names.includes(NOME_DO_FICHEIRO), `falta ${NOME_DO_FICHEIRO} em names`);
});

test('o ficheiro das boas-vindas vistas não está na árvore a entregar', () => {
    assert.equal(fs.existsSync(path.join(RAIZ, NOME_DO_FICHEIRO)), false);
});

test('o nome do ficheiro da CLI é o mesmo que a policy e o .gitignore cobrem', () => {
    const fonte = fs.readFileSync(path.join(RAIZ, 'cli', 'src', 'boas-vindas-vistas.js'), 'utf8');
    assert.ok(fonte.includes(`'${NOME_DO_FICHEIRO}'`), 'o nome em cli/src/boas-vindas-vistas.js tem de ser o da policy');
});
