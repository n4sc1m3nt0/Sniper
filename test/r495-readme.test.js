'use strict';
// R495: o README fala em tom de venda, mas cada número que dá tem de continuar verdadeiro. Este teste prende-os à fonte.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PAUSA_NA_ABERTURA_MS } = require('../src/pausaEntreRondas');

const RAIZ = path.join(__dirname, '..');
const ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');
const README = ler('README.md');

test('R495: o número de garantias do README é o de docs/GARANTIAS.md', () => {
    const m = /\[(\d+) garantias por escrito\]\(docs\/GARANTIAS\.md\)/.exec(README);
    assert.ok(m, 'o README diz quantas garantias há, com a ligação');
    assert.equal(Number(m[1]), (ler('docs', 'GARANTIAS.md').match(/^## G\d+ · /gm) || []).length);
});

test('R495: a pausa à volta da abertura que o README diz é a do código', () => {
    const m = /de (\d+) em \1 ms/.exec(README);
    assert.ok(m, 'o README diz a pausa à volta da abertura');
    assert.equal(Number(m[1]), PAUSA_NA_ABERTURA_MS);
});

test('R495: o tempo até à primeira UC pronta é o da última medição em docs/MEDIR-ABERTURA.md, e diz que é contra o simulador', () => {
    const m = /(?:^|\n)([^\n]*)pronta a gravar (\d+),(\d) s depois/.exec(README);
    assert.ok(m, 'o README dá o tempo medido');
    assert.match(m[1], /simulador/, 'o README diz que a medição é contra o simulador');
    const linhas = ler('docs', 'MEDIR-ABERTURA.md').split('\n').filter(l => /^\| \*\*Depois\*\*/.test(l));
    const ultima = linhas[linhas.length - 1];
    const ms = Number(/\*\*\+(\d+) ms pronta a gravar\*\*/.exec(ultima)?.[1]);
    assert.ok(ms > 0, 'a tabela de MEDIR-ABERTURA tem a linha «Depois» com o «pronta a gravar»');
    assert.equal(`${m[2]},${m[3]}`, (Math.round(ms / 100) / 10).toFixed(1).replace('.', ','));
});

test('R495: o README guarda o aviso de uso responsável e não promete a vaga', () => {
    assert.match(README, /^## Uso responsável$/m);
    assert.match(README, /por tua conta e risco/);
    assert.match(README, /Não é um projeto oficial nem tem qualquer ligação à Universidade de Coimbra/);
    assert.match(README, /nenhum bot cria vagas/);
    assert.doesNotMatch(README, /garant\w* (?:a|uma|que) (?:vaga|turma|consegues)|100 ?%/i, 'o README não pode garantir a vaga');
});

test('R495: todas as ligações locais do README e da referência técnica apontam para ficheiros que existem', () => {
    for (const [ficheiro, texto] of [['README.md', README], [path.join('docs', 'REFERENCIA.md'), ler('docs', 'REFERENCIA.md')]]) {
        const ligacoes = [...texto.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)].map(m => m[1]).filter(l => !/^https?:/.test(l));
        assert.ok(ligacoes.length > 0, ficheiro);
        for (const l of ligacoes) assert.ok(fs.existsSync(path.join(RAIZ, path.dirname(ficheiro), l)), `${ficheiro}: ligação partida: ${l}`);
    }
});
