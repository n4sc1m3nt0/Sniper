'use strict';
// Notado na ronda 10: `config.example.json` não mostrava `perfis` (C1.9).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validarConfig } = require('../src/config');

const texto = fs.readFileSync(path.join(__dirname, '..', 'config.example.json'), 'utf8');
const exemplo = JSON.parse(texto);

test('config.example.json mostra uma UC com `perfis` (uma turma por tipo)', () => {
    const comPerfis = exemplo.unidadesCurriculares.filter(uc => uc.perfis);
    assert.equal(comPerfis.length, 1);
    assert.ok(Object.keys(comPerfis[0].perfis).length >= 2, 'o exemplo deve ter pelo menos dois tipos (TP e PL)');
    assert.equal(comPerfis[0].opcoes, undefined, '`opcoes` e `perfis` não se misturam');
});

test('config.example.json recusa-se a correr tal como está (tem de ser preenchido)', () => {
    assert.throws(() => validarConfig(JSON.parse(texto)), /PREENCHER/);
});

test('config.example.json, depois de preenchido, é uma config válida', () => {
    const preenchido = JSON.parse(texto);
    preenchido.unidadesCurriculares.forEach((uc, i) => {
        uc.nome = `UC exemplo ${i + 1}`;
        if (uc.opcoes) uc.opcoes = ['TP1'];
        if (uc.perfis) for (const tipo of Object.keys(uc.perfis)) uc.perfis[tipo] = uc.perfis[tipo].map((_, j) => `${tipo}${j + 1}`);
    });
    const config = validarConfig(preenchido);
    assert.ok(config.unidadesCurriculares.some(uc => uc.perfis));
});
