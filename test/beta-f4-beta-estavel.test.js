'use strict';
// Beta F4 (decisão 25 da R440): `node scripts/beta-estavel.js` verifica o critério de «beta estável» (secção 6 da auditoria). Aqui testam-se as
// partes puras; o script inteiro corre o check, a suite da cli e o ensaio-caos, por isso não corre dentro do próprio check.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fasesPorFazer, medicaoRegistada, COMANDOS, DO_DONO, linhasDoResultado } = require('../scripts/beta-estavel');

test('F4: fasesPorFazer lê o cartão C7 do ROADMAP; sem cartão, faltam todas', () => {
    assert.deepEqual(fasesPorFazer('- **C7** (x; A1 ✅ (fase A feita); (fase B feita); (fase C feita)) **Beta**'), ['D', 'E', 'F']);
    assert.deepEqual(fasesPorFazer('- **C6** (fase A feita)\n'), ['A', 'B', 'C', 'D', 'E', 'F']);
    assert.deepEqual(fasesPorFazer('- **C7** a fase B, a fase C, a fase D, a fase E e a fase F ainda não (fase A feita)'), ['B', 'C', 'D', 'E', 'F'], 'só «(fase X feita)» conta');
    const todas = '- **C7** ' + ['A', 'B', 'C', 'D', 'E', 'F'].map(f => `(fase ${f} feita)`).join(' ');
    assert.deepEqual(fasesPorFazer(`linha\n${todas}\n`), []);
});

test('F4: medicaoRegistada pede a linha do antes e a do depois (esta com o comando)', () => {
    assert.deepEqual(medicaoRegistada('| **Antes** | R440 |\n| **Depois** | R467 | `npm run medir-abertura` |'), { antes: true, depois: true });
    assert.deepEqual(medicaoRegistada('| **Antes** | R440 |\n| **Depois** | R467 | à mão |'), { antes: true, depois: false });
    assert.deepEqual(medicaoRegistada(''), { antes: false, depois: false });
    assert.deepEqual(medicaoRegistada(fs.readFileSync(path.join(__dirname, '..', 'docs', 'MEDIR-ABERTURA.md'), 'utf8')), { antes: true, depois: true });
});

test('F4: os comandos do critério são o check, a suite e a cobertura da cli e o ensaio-caos; nenhum arma o modo real', () => {
    assert.deepEqual(COMANDOS.map(c => c.nome), ['npm run check', 'npm --prefix cli test', 'cobertura da cli', 'npm run ensaio-caos']);
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'beta-estavel.js'), 'utf8');
    assert.match(fonte, /DRY_RUN: 'true'/);
});

test('F4: o resultado diz cumpre/FALTA por critério, lista o que é do dono e nunca o dá por cumprido', () => {
    const tudo = linhasDoResultado([{ criterio: 1, texto: 'a', cumpre: true }, { criterio: 2, texto: 'b', cumpre: true }]);
    assert.equal(tudo[0], 'cumpre  1. a');
    assert.equal(tudo.at(-1), 'Os critérios verificáveis cumprem-se; falta o que é do dono.');
    assert.equal(tudo.filter(l => l.startsWith('do dono ')).length, DO_DONO.length);
    assert.ok(DO_DONO.some(d => d.startsWith('G-29')));
    assert.ok(!DO_DONO.some(d => d.startsWith('G-24')), 'R498: o G-24 foi fechado pelo dono');
    const falta = linhasDoResultado([{ criterio: 4, texto: 'medir', cumpre: false, detalhe: 'sem depois' }]);
    assert.equal(falta[0], 'FALTA   4. medir (sem depois)');
    assert.equal(falta.at(-1), 'Beta ainda não estável: 1 critério(s) por cumprir.');
});
