'use strict';
// Ronda 363: `notificar` e `notificarSemAguardar` (src/inscrever.js) escreviam duas vezes o formato das
// linhas do push. Agora vive em `src/linhasDoResultado.js`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { linhasDoResultado, depoisDaAbertura } = require('../src/linhasDoResultado');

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

test('557: com as UCs do config diz que escolha era e, na corrida, quanto tempo passou da abertura', () => {
    const ucs = [{ nome: 'A', opcoes: ['TP1', 'TP2'] }, { nome: 'B', perfis: { TP: ['TP1'], PL: ['PL1', 'PL2'] } }];
    assert.deepEqual(linhasDoResultado([
        { uc: 'A', turma: 'TP2', sucesso: true, depoisDaAberturaMs: 3240 }, { uc: 'B', turma: 'TP1 e PL2', sucesso: true, simulado: true }, { uc: 'C', turma: 'T1', sucesso: true }
    ], ucs), ['A: OK (TP2, 2.ª escolha, 3,2 s depois da abertura)', 'B: OK (TP1 e PL2, TP: 1.ª escolha · PL: 2.ª escolha, simulado)', 'C: OK (T1)']);
});

test('557: o tempo só se diz se havia hora marcada e se foi mesmo a seguir a ela', () => {
    assert.deepEqual(depoisDaAbertura(1000, 3500), { depoisDaAberturaMs: 2500 });
    for (const [alvo, agora] of [[NaN, 5], [Infinity, 5], [1000, 900], [0, 11 * 60_000]]) assert.deepEqual(depoisDaAbertura(alvo, agora), {});
});
