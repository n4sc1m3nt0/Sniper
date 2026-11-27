'use strict';

// C3.3: o vigia avisa quando uma vaga ABRE, não só da primeira vez que a vê aberta.
// Uma vaga que abre, fecha e volta a abrir é um aviso novo (o dono pode já ter perdido o 1.º).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('transicoesDeVagas: só avisa as que passam de fechada a aberta', () => {
    const { transicoesDeVagas } = require('../src/vigiaCore');
    const abertas = new Set();
    assert.deepEqual(transicoesDeVagas(abertas, 'AM1', ['TP1', 'TP2']), ['TP1', 'TP2']);
    assert.deepEqual(transicoesDeVagas(abertas, 'AM1', ['TP1', 'TP2']), [], 'continuam abertas: sem aviso repetido');
    assert.deepEqual(transicoesDeVagas(abertas, 'AM1', ['TP2']), [], 'TP1 fechou: nada a avisar, mas fica registado');
    assert.deepEqual(transicoesDeVagas(abertas, 'AM1', ['TP1', 'TP2']), ['TP1'], 'TP1 reabriu: aviso novo');
});

test('transicoesDeVagas: UCs diferentes não se misturam, mesmo com a mesma turma', () => {
    const { transicoesDeVagas } = require('../src/vigiaCore');
    const abertas = new Set();
    assert.deepEqual(transicoesDeVagas(abertas, 'AM1', ['TP1']), ['TP1']);
    assert.deepEqual(transicoesDeVagas(abertas, 'ED', ['TP1']), ['TP1']);
    assert.deepEqual(transicoesDeVagas(abertas, 'ED', []), []);
    assert.deepEqual(transicoesDeVagas(abertas, 'AM1', ['TP1']), [], 'o fecho de ED não mexe em AM1');
});

test('o vigia usa transicoesDeVagas em vez de um conjunto que nunca se esvazia', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'vigia.js'), 'utf8');
    assert.match(fonte, /transicoesDeVagas\(/);
    assert.doesNotMatch(fonte, /notificados\.add\(/);
});
