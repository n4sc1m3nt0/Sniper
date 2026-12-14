'use strict';
// Beta F3 (decisão 12 da R440): `docs/GARANTIAS.md` diz o que o Sniper promete, e cada promessa aponta para o teste que a prova. Este teste corre
// no `npm run check` e falha quando uma promessa não tem prova, quando a prova aponta para um ficheiro ou um teste que não existe (por exemplo,
// porque mudou de nome), quando o teste está desligado (`skip`/`todo`) ou quando o ficheiro de teste não é dos que o `check` corre (os da raiz).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { lerGarantias, testesDoFicheiro, problemasDasGarantias } = require('../scripts/garantias');

const RAIZ = path.join(__dirname, '..');
const DOC = `# Garantias

## G1 · Nada se grava sem pedires

Explicação.

- Prova: \`test/a.test.js\` › «o primeiro»
- Prova: \`test/b.test.js\` › «o segundo, com «aspas» dentro»

## G2 · Outra

- Prova: \`test/a.test.js\` › «o terceiro»
`;

test('F3: lerGarantias tira cada promessa com as suas provas (ficheiro e título exato)', () => {
    assert.deepEqual(lerGarantias(DOC), [
        { id: 'G1', titulo: 'Nada se grava sem pedires', provas: [{ ficheiro: 'test/a.test.js', teste: 'o primeiro' }, { ficheiro: 'test/b.test.js', teste: 'o segundo, com «aspas» dentro' }] },
        { id: 'G2', titulo: 'Outra', provas: [{ ficheiro: 'test/a.test.js', teste: 'o terceiro' }] }
    ]);
});

test('F3: testesDoFicheiro lê os títulos e diz quais estão desligados', () => {
    const fonte = "test('ligado', () => {});\ntest.skip('com skip', () => {});\ntest('com opção', { skip: true }, () => {});\ntest(\"aspas duplas\", () => {});\n  test('todo', { todo: 'x' }, () => {});\n";
    assert.deepEqual(testesDoFicheiro(fonte), [
        { titulo: 'ligado', desligado: false }, { titulo: 'com skip', desligado: true }, { titulo: 'com opção', desligado: true },
        { titulo: 'aspas duplas', desligado: false }, { titulo: 'todo', desligado: true }
    ]);
    assert.deepEqual(testesDoFicheiro("test('a d\\'água', () => {});"), [{ titulo: "a d'água", desligado: false }]);
});

test('F3: problemasDasGarantias apanha promessa sem prova, ficheiro em falta, título em falta, teste desligado e ficheiro fora do check', () => {
    const ficheiros = { 'test/a.test.js': "test('o primeiro', () => {});\ntest.skip('o terceiro', () => {});\n", 'cli/test/c.test.js': "test('da cli', () => {});\n" };
    const ler = f => (f in ficheiros ? ficheiros[f] : null);
    const doc = `${DOC}\n## G3 · Sem prova\n\nNada.\n\n## G4 · Da CLI\n\n- Prova: \`cli/test/c.test.js\` › «da cli»\n`;
    assert.deepEqual(problemasDasGarantias(lerGarantias(doc), ler), [
        'G1: test/b.test.js não existe.',
        'G2: o teste «o terceiro» de test/a.test.js está desligado (skip ou todo).',
        'G3: a promessa não tem nenhuma prova.',
        'G4: cli/test/c.test.js não corre no npm run check (só test/**/*.test.js).'
    ]);
    const semTitulo = lerGarantias('## G9 · X\n\n- Prova: `test/a.test.js` › «outro nome»\n');
    assert.deepEqual(problemasDasGarantias(semTitulo, ler), ['G9: test/a.test.js não tem o teste «outro nome».']);
    assert.deepEqual(problemasDasGarantias([], ler), ['docs/GARANTIAS.md não tem nenhuma promessa.']);
    const parecido = lerGarantias('## G8 · X\n\n- Prova: `test/a.test.js` › «o primeiro, mas outro»\n');
    assert.deepEqual(problemasDasGarantias(parecido, ler), ['G8: test/a.test.js não tem o teste «o primeiro, mas outro».'], 'o título tem de ser exato');
});

test('F3: os números das promessas são únicos', () => {
    const repetido = lerGarantias('## G1 · A\n\n- Prova: `test/a.test.js` › «o primeiro»\n\n## G1 · B\n\n- Prova: `test/a.test.js` › «o primeiro»\n');
    assert.deepEqual(problemasDasGarantias(repetido, () => "test('o primeiro', () => {});"), ['G1: o número repete-se.']);
});

test('F3: docs/GARANTIAS.md não tem promessas sem teste, e cada prova é um teste ligado que o check corre', () => {
    const texto = fs.readFileSync(path.join(RAIZ, 'docs', 'GARANTIAS.md'), 'utf8');
    const garantias = lerGarantias(texto);
    assert.ok(garantias.length >= 10, `só ${garantias.length} promessas`);
    const ler = f => { try { return fs.readFileSync(path.join(RAIZ, f), 'utf8'); } catch (_) { return null; } };
    assert.deepEqual(problemasDasGarantias(garantias, ler), []);
});
