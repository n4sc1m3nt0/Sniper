'use strict';
// R539 (o dono: «Podes abusar mesmo nas claims, depois pões um asterisco discreto a dizer que foi medido em teste»): o site é ousado, mas
// cada número com asterisco foi mesmo medido, e a nota diz em que condições. Aqui prende-se cada um à fonte.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { segundosDasTresUcs } = require('./ajudas/medicoes.js');
const { cenarioSintetico, combinacoesDe } = require('../src/espacoDeProcura.js');
const { otimizarComEstatistica } = require('../src/otimizador.js');
const RAIZ = path.join(__dirname, '..');
const INICIO = fs.readFileSync(path.join(RAIZ, 'site/src/pages/index.astro'), 'utf8');
const DADOS = fs.readFileSync(path.join(RAIZ, 'site/src/dados.ts'), 'utf8');
const dado = (/** @type {string} */ nome) => new RegExp(`export const ${nome} = '([^']+)'`).exec(DADOS)?.[1];

test('539: os 60 milhões de horários são os de 5 UCs com TP e PL, 6 turmas de cada, e o iA resolve-os até ao fim, dentro do orçamento da proposta', () => {
    const orcamento = Number(/ORCAMENTO_DE_NOS = ([\d_]+)/.exec(fs.readFileSync(path.join(RAIZ, 'src/proposta.js'), 'utf8'))?.[1].replace(/_/g, ''));
    assert.ok(orcamento > 0);
    for (const semente of [1, 2, 3]) {
        const cursos = cenarioSintetico({ grupos: 10, opcoes: 6, semanas: 15, semente });
        assert.equal(combinacoesDe(cursos), 60_466_176);
        const r = otimizarComEstatistica(cursos, [], {}, orcamento);
        assert.equal(r.completa, true, 'a procura acabou: é mesmo o melhor');
    }
    assert.equal(dado('HORARIOS'), '60 milhões');
    assert.match(INICIO, /60 M<sup>\*<\/sup>/);
});

test('539: o tempo das três UCs é o da última medição, e «menos de 2 s» continua verdade', () => {
    assert.equal(dado('SEGUNDOS_TRES_UCS'), segundosDasTresUcs());
    assert.ok(Number(segundosDasTresUcs().replace(',', '.')) < 2);
    assert.match(INICIO, /&lt; 2 s<sup>\*<\/sup>/);
});

test('539: a nota do asterisco diz que foi medido em teste, em que condições, e o que muda no dia', () => {
    const nota = /<p class="demo-nota">(\* [^<]+)<\/p>/.exec(INICIO)?.[1] ?? '';
    for (const r of [/Medido em teste/, /5 UCs com TP e PL, 6 turmas de cada/, /simulador/, /vagas que houver/]) assert.match(nota, r);
});

test('539: o site não garante a vaga nem mostra números que só interessam a quem programa', () => {
    const texto = INICIO.slice(INICIO.indexOf('const blocos'));
    assert.doesNotMatch(texto, /garant\w* (?:a|uma|que) (?:vaga|turma|consegues)|100 ?%/i);
    assert.doesNotMatch(texto, /\d+ ms\b|testes automáticos/);
});
