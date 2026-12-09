'use strict';
// Ronda 363: `notificar` e `notificarSemAguardar` (src/inscrever.js) escreviam duas vezes o formato das
// linhas do push. Agora vive em `src/linhasDoResultado.js`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { linhasDoResultado } = require('../src/linhasDoResultado');

const RAIZ = path.join(__dirname, '..');

test('sucesso: «UC: OK (turma)»', () => {
    assert.deepEqual(linhasDoResultado([{ uc: 'Algoritmos', turma: 'TP1', sucesso: true }]), ['Algoritmos: OK (TP1)']);
});

test('sucesso simulado: diz «simulado»', () => {
    assert.deepEqual(linhasDoResultado([{ uc: 'Algoritmos', turma: 'TP1', sucesso: true, simulado: true }]), ['Algoritmos: OK (TP1, simulado)']);
});

test('falha: «UC: FALHOU (motivo)»', () => {
    assert.deepEqual(linhasDoResultado([{ uc: 'Redes', turma: null, sucesso: false, motivo: 'sem vaga' }]), ['Redes: FALHOU (sem vaga)']);
});

test('uma linha por resultado, pela mesma ordem; lista vazia dá lista vazia', () => {
    const r = [
        { uc: 'A', turma: 'T1', sucesso: true },
        { uc: 'B', turma: null, sucesso: false, motivo: 'x' }
    ];
    assert.deepEqual(linhasDoResultado(r), ['A: OK (T1)', 'B: FALHOU (x)']);
    assert.deepEqual(linhasDoResultado([]), []);
});

test('inscrever.js já não escreve o formato à mão: usa linhasDoResultado nas duas notificações', () => {
    const codigo = fs.readFileSync(path.join(RAIZ, 'src', 'inscrever.js'), 'utf8');
    assert.ok(!codigo.includes('FALHOU ('), 'o texto «FALHOU (» deve viver só em src/linhasDoResultado.js');
    const usos = codigo.match(/linhasDoResultado\(/g) || [];
    assert.equal(usos.length, 2);
});
