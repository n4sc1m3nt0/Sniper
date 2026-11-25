'use strict';

// C4.1 / D53: o guia para outro aluno só vale se os comandos existirem, as ligações
// funcionarem e nunca mandar gravar a sério nem partilhar segredos.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const GUIA = path.join(RAIZ, 'docs', 'OUTRO-ALUNO.md');
const ler = () => fs.readFileSync(GUIA, 'utf8');

test('o guia existe e tem as secções de quem começa do zero', () => {
    assert.ok(fs.existsSync(GUIA), 'falta docs/OUTRO-ALUNO.md');
    const texto = ler();
    for (const titulo of ['Antes de começar', 'Instalar', 'Configurar', 'Testar sem risco', 'O que nunca partilhar', 'No dia', 'Se algo correr mal']) {
        assert.match(texto, new RegExp(`^## .*${titulo}`, 'm'), `falta a secção ${titulo}`);
    }
});

test('todo o `npm run X` do guia é um script do package.json', () => {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
    const citados = [...ler().matchAll(/npm run ([a-z][a-z0-9-]*)/g)].map(m => m[1]);
    assert.ok(citados.length >= 6, 'o guia devia citar os comandos reais');
    assert.deepEqual([...new Set(citados)].filter(nome => !(nome in scripts)), []);
});

test('as ligações do guia apontam para ficheiros que existem', () => {
    const ligacoes = [...ler().matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map(m => m[1]).filter(l => !/^https?:/.test(l));
    assert.ok(ligacoes.length >= 2);
    for (const ligacao of ligacoes) assert.ok(fs.existsSync(path.join(path.dirname(GUIA), ligacao)), `ligação partida: ${ligacao}`);
});

test('o guia nunca manda gravar a sério: remete para o runbook', () => {
    const texto = ler();
    assert.doesNotMatch(texto, /DRY_RUN=false/);
    assert.match(texto, /RUNBOOK-DIA-D\.md/);
    assert.match(texto, /simula/i);
});

test('o guia nomeia o que nunca se partilha', () => {
    const secao = ler().split(/^## /m).find(s => s.startsWith('O que nunca partilhar')) || '';
    for (const nome of ['.env', 'auth.json', 'config.json', 'estado.json', 'capturas']) {
        assert.ok(secao.includes(nome), `a secção não nomeia ${nome}`);
    }
});

test('o README liga ao guia', () => {
    assert.match(fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8'), /docs\/OUTRO-ALUNO\.md/);
});
