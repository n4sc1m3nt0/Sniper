import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { Ecra } = await import('../src/ecra.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const cabecalho = props => semCor(render(h(Ecra, { colunas: 80, linhas: 24, nome: 'Sniper', versao: '2.0.124', ...props }, h(Text, null, 'corpo'))).lastFrame()).split('\n')[0];

test('cabeçalho: o modo e a hora ficam juntos à direita, e o contexto vem a seguir à versão', () => {
    const linha = cabecalho({ modo: 'simulacao', contexto: 'Estado', hora: '14:03:22' });
    assert.match(linha, /^ ✦ Sniper v2\.0\.124\s+Estado\s+simulação ● 14:03:22$/);
});

test('cabeçalho: sem hora só aparece o modo', () => {
    const linha = cabecalho({ modo: 'gravacao', contexto: 'Turmas' });
    assert.match(linha, /^ ✦ Sniper v2\.0\.124\s+Turmas\s+gravação real ●$/);
    assert.doesNotMatch(linha, /\d\d:\d\d/);
});

test('cabeçalho: o modo e a hora nunca se cortam, mesmo a 60 colunas com um contexto comprido (corta-se o contexto)', () => {
    const q = render(h(Ecra, { colunas: 60, linhas: 20, modo: 'gravacao', nome: 'Sniper', versao: '2.0.124', contexto: 'Ensaio · a correr com um nome muito comprido', hora: '14:03:22' }, h(Text, null, 'corpo'))).lastFrame();
    const linhas = semCor(q).split('\n');
    assert.equal(linhas.length, 20, 'o cabeçalho continua a ser uma linha');
    assert.match(linhas[0], /gravação real ● 14:03:22$/);
    assert.ok(linhas[0].length <= 60);
    assert.match(linhas[1], /^ ━{9}─/, 'a linha fina continua logo por baixo');
});

const estado = { erro: null, registo: [], resumo: { total: 1, confirmadas: 1, incertas: [], itens: [{ nome: 'A', estado: 'feito' }] } };
