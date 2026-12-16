'use strict';

// R348 (A9, D315): os documentos dizem que o iA é o caminho principal (e não um autopiloto opcional), sem tirar o que a D204 fixa
// (regras e planeador, sem modelo de linguagem; «sim» em cada passo; o iA nunca grava uma inscrição) e sem jargão do desenvolvimento no README.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');

test('o README apresenta o iA como o caminho principal da CLI, em linguagem simples', () => {
    const readme = ler('README.md');
    const m = readme.match(/^## O iA\b[^\n]*\n([\s\S]*?)(?=^## )/m); // R495: o título mudou com o tom novo do README
    assert.ok(m, 'falta a secção do iA no README');
    const corpo = m[1];
    assert.match(corpo, /npm run cli/, 'a secção não diz como se abre');
    assert.match(corpo, /Enter/, 'a secção não diz que o Enter do estado abre o iA');
    assert.match(corpo, /«sim»/, 'a secção não diz que cada passo pede o «sim»');
    assert.match(corpo, /nunca grava/i, 'a secção não diz que o iA nunca grava uma inscrição');
    assert.match(corpo, /simulação/i, 'a secção não diz que o modo por omissão é a simulação');
    assert.match(corpo, /Turmas, Configurações e Automação|controlo manual/i, 'a secção não diz que o controlo manual continua');
    assert.ok(!/\bD\d{2,3}\b|modelo de linguagem|\bregra \d\b/.test(corpo), 'a secção do README tem jargão do desenvolvimento (D…, regra N, modelo de linguagem)');
});

test('a referência técnica já não deixa a linha do `npm run cli` sem dizer que o Enter abre o iA (R495: a tabela saiu do README)', () => {
    const linha = ler('docs', 'REFERENCIA.md').split('\n').find(l => l.startsWith('| `npm run cli` |'));
    assert.ok(linha, 'falta a linha do npm run cli');
    assert.match(linha, /iA/, 'a linha do `npm run cli` não menciona o iA');
});

test('o plano do iA diz que é o caminho principal e já não «um autopiloto, não um modo persistente»', () => {
    const plano = ler('docs', 'PLANO-iA-E-LANCAMENTO.md');
    assert.match(plano, /caminho principal/, 'o plano não diz «caminho principal»');
    assert.match(plano, /D315/, 'o plano não cita a D315');
    assert.ok(!/\*\*É um autopiloto, não um modo persistente\*\*/.test(plano), 'o plano ainda abre com «É um autopiloto, não um modo persistente»');
    const par = plano.split('\n').find(l => l.startsWith('**É o caminho principal de utilização**'));
    assert.ok(par, 'falta o parágrafo «É o caminho principal de utilização»');
    assert.match(par, /não usa modelo de linguagem/, 'o parágrafo perdeu o que a D204 fixa (sem modelo de linguagem)');
    assert.match(par, /nunca grava uma inscrição/, 'o parágrafo perdeu o «nunca grava uma inscrição»');
    assert.match(par, /«sim»/, 'o parágrafo perdeu o «sim» em cada passo');
});

test('a secção 1 do desenho do iA diz que é o caminho principal', () => {
    const desenho = ler('docs', 'DESIGN-iA.md');
    const m = desenho.match(/^## 1\. A promessa\n([\s\S]*?)(?=^## 2\.)/m);
    assert.ok(m, 'falta a secção 1');
    assert.match(m[1], /caminho principal/, 'a secção 1 não diz «caminho principal»');
    assert.match(m[1], /D315/, 'a secção 1 não cita a D315');
});

test('a A9 está marcada como feita no desenho do iA e no ROADMAP', () => {
    assert.match(ler('docs', 'DESIGN-iA.md'), /\| \*\*A9\*\* ✅ R348 \|/, 'a linha da A9 não está marcada como feita (R348)');
    assert.match(ler('ROADMAP.md'), /\*\*R348 \(A9/, 'o ROADMAP não tem a entrada da R348 (A9)');
});
