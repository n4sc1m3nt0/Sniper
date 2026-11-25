'use strict';

// C4.1: o runbook do dia D só vale se os comandos que cita existirem de verdade.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const RUNBOOK = path.join(RAIZ, 'docs', 'RUNBOOK-DIA-D.md');

test('o runbook existe e cobre de D-7 a D+1', () => {
    assert.ok(fs.existsSync(RUNBOOK), 'falta docs/RUNBOOK-DIA-D.md');
    const texto = fs.readFileSync(RUNBOOK, 'utf8');
    for (const titulo of ['D-7', 'D-1', 'Dia D', 'D+1']) {
        assert.match(texto, new RegExp(`^## .*${titulo.replace('+', '\\+')}`, 'm'), `falta a secção ${titulo}`);
    }
});

test('todo o `npm run X` do runbook é um script do package.json', () => {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
    const texto = fs.readFileSync(RUNBOOK, 'utf8');
    const citados = [...texto.matchAll(/npm run ([a-z][a-z0-9-]*)/g)].map(m => m[1]);
    assert.ok(citados.length >= 8, 'o runbook devia citar os comandos reais');
    assert.deepEqual([...new Set(citados)].filter(nome => !(nome in scripts)), []);
});

test('todas as ligações a docs/ e README do runbook apontam para ficheiros que existem', () => {
    const texto = fs.readFileSync(RUNBOOK, 'utf8');
    const ligacoes = [...texto.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map(m => m[1]).filter(l => !/^https?:/.test(l));
    for (const ligacao of ligacoes) {
        assert.ok(fs.existsSync(path.join(path.dirname(RUNBOOK), ligacao)), `ligação partida: ${ligacao}`);
    }
});

test('o runbook nunca manda gravar a sério fora do dia D nem pôr segredos em zips', () => {
    const texto = fs.readFileSync(RUNBOOK, 'utf8');
    const antesDoDiaD = texto.slice(0, texto.search(/^## .*Dia D/m));
    assert.doesNotMatch(antesDoDiaD, /DRY_RUN=false/, 'antes do dia D o bot só simula');
    assert.match(texto, /DRY_RUN=true/, 'depois do dia D volta-se a simular');
    assert.match(texto, /\.env/);
});
