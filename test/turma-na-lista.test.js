'use strict';
// Ronda 362: a procura do código de um perfil na lista de inscrições já não monta um RegExp com o perfil.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { codigoDoPerfilNaLista } = require('../src/turmaNaLista');

test('acha o código do perfil e ignora os outros tipos', () => {
    assert.equal(codigoDoPerfilNaLista('TP2 PL9', 'PL'), 'PL9');
    assert.equal(codigoDoPerfilNaLista('TP2 PL9', 'TP'), 'TP2');
    assert.equal(codigoDoPerfilNaLista('', 'PL'), undefined);
});

test('o perfil é texto, não padrão: «.» e «P|T» não apanham nada que não seja igual', () => {
    assert.equal(codigoDoPerfilNaLista('PL9 TP2', 'P.'), undefined);
    assert.equal(codigoDoPerfilNaLista('PL9 TP2', 'P|T'), undefined);
});

test('um perfil que não é padrão válido não rebenta', () => {
    assert.doesNotThrow(() => codigoDoPerfilNaLista('PL9', '('));
    assert.equal(codigoDoPerfilNaLista('PL9', '('), undefined);
});

test('o prefixo não chega: «PL» não apanha «PLX1» nem «APL1»', () => {
    assert.equal(codigoDoPerfilNaLista('PLX1 APL1', 'PL'), undefined);
});

test('a rota dos perfis usa a função e já não monta o RegExp com o perfil', () => {
    // R367: a rota dos perfis saiu de inscrever.js para inscricaoPorPerfis.js; lêem-se os dois.
    const rota = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscricaoPorPerfis.js'), 'utf8');
    const inscrever = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscrever.js'), 'utf8');
    assert.match(rota, /codigoDoPerfilNaLista\(/);
    for (const fonte of [rota, inscrever]) assert.doesNotMatch(fonte, /new RegExp\(`\^\$\{perfil\}/);
});
