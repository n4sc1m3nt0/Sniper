'use strict';
// R539 (o dono: «Podes abusar mesmo nas claims, depois pões um asterisco discreto a dizer que foi medido em teste»): o site é ousado, mas
// cada número com asterisco foi mesmo medido, e a nota diz em que condições. Aqui prende-se cada um à fonte.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { segundosDasTresUcs } = require('./ajudas/medicoes.js');
const { INICIO_DIAS } = require('../src/vigiaDiaria.js');
const RAIZ = path.join(__dirname, '..');
const INICIO = fs.readFileSync(path.join(RAIZ, 'site/src/pages/index.astro'), 'utf8');
const DADOS = fs.readFileSync(path.join(RAIZ, 'site/src/dados.ts'), 'utf8');
const dado = (/** @type {string} */ nome) => new RegExp(`export const ${nome} = '([^']+)'`).exec(DADOS)?.[1];

const CLAIMS = [...INICIO.slice(INICIO.indexOf('const CLAIMS'), INICIO.indexOf('const blocos')).matchAll(/\['([^']+)', '([^']+)'(, true)?\]/g)].map(m => ({ valor: m[1], texto: m[2], medido: !!m[3] }));
const claim = (/** @type {RegExp} */ r) => { const c = CLAIMS.find(x => r.test(x.texto)); assert.ok(c, `falta a claim ${r}`); return c; };

test('540: a roleta tem quatro rolos cheios, sem claims repetidas, e só o que foi medido leva asterisco', () => {
    assert.equal(CLAIMS.length, 12);
    assert.equal(new Set(CLAIMS.map(c => c.texto)).size, CLAIMS.length);
    assert.deepEqual(CLAIMS.filter(c => c.medido).map(c => c.valor), ['< 2 s']);
});

test('540: os números da roleta são os do código', () => {
    assert.equal(claim(/já está de guarda/).valor, `${INICIO_DIAS} dias`);
    const pontos = (/const PONTOS = (.*);/.exec(fs.readFileSync(path.join(RAIZ, 'src/pontosControlo.js'), 'utf8'))?.[1].match(/'T-\d+'/g) ?? []).length;
    assert.equal(claim(/confere tudo/).valor, `${pontos}×`);
});

test('540: nada no site nem no README depende do curso de quem lê (as combinações de horários)', () => {
    for (const texto of [INICIO, DADOS, fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8')]) assert.doesNotMatch(texto, /milhões|60 M\b/);
});

test('539: o tempo das três UCs é o da última medição, e «menos de 2 s» continua verdade', () => {
    assert.equal(dado('SEGUNDOS_TRES_UCS'), segundosDasTresUcs());
    assert.ok(Number(segundosDasTresUcs().replace(',', '.')) < 2);
    assert.deepEqual(claim(/três UCs prontas/), { valor: '< 2 s', texto: 'para ter três UCs prontas a gravar', medido: true });
});

test('539: a nota do asterisco diz que foi medido em teste, em que condições, e o que muda no dia', () => {
    const nota = /<p class="demo-nota">(\* [^<]+)<\/p>/.exec(INICIO)?.[1] ?? '';
    for (const r of [/Medido em teste/, /simulador/, /vagas que houver/]) assert.match(nota, r);
});

test('539: o site não garante a vaga nem mostra números que só interessam a quem programa', () => {
    const texto = INICIO.slice(INICIO.indexOf('const CLAIMS'));
    assert.doesNotMatch(texto, /garant\w* (?:a|uma|que) (?:vaga|turma|consegues)|100 ?%/i);
    assert.doesNotMatch(texto, /\d+ ms\b|testes automáticos/);
});
