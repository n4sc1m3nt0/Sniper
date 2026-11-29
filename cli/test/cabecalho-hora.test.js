import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { Ecra } = await import('../src/ecra.js');
const { EcraEstado } = await import('../src/ecra-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const cabecalho = props => semCor(render(h(Ecra, { colunas: 80, linhas: 24, nome: 'InforEstudante', versao: '2.0.124', ...props }, h(Text, null, 'corpo'))).lastFrame()).split('\n')[0];

test('cabeçalho: o modo e a hora ficam juntos à direita, e o contexto vem a seguir à versão', () => {
    const linha = cabecalho({ modo: 'simulacao', contexto: 'Estado', hora: '14:03:22' });
    assert.match(linha, /^ InforEstudante 2\.0\.124\s+Estado\s+simulação ● 14:03:22$/);
});

test('cabeçalho: sem hora só aparece o modo', () => {
    const linha = cabecalho({ modo: 'gravacao', contexto: 'Turmas' });
    assert.match(linha, /^ InforEstudante 2\.0\.124\s+Turmas\s+gravação real ●$/);
    assert.doesNotMatch(linha, /\d\d:\d\d/);
});

test('cabeçalho: o modo e a hora nunca se cortam, mesmo a 60 colunas com um contexto comprido (corta-se o contexto)', () => {
    const q = render(h(Ecra, { colunas: 60, linhas: 20, modo: 'gravacao', nome: 'InforEstudante', versao: '2.0.124', contexto: 'Ensaio · a correr com um nome muito comprido', hora: '14:03:22' }, h(Text, null, 'corpo'))).lastFrame();
    const linhas = semCor(q).split('\n');
    assert.equal(linhas.length, 20, 'o cabeçalho continua a ser uma linha');
    assert.match(linhas[0], /gravação real ● 14:03:22$/);
    assert.ok(linhas[0].length <= 60);
    assert.match(linhas[1], /^ ━{4}─/, 'a linha fina continua logo por baixo');
});

const estado = { erro: null, registo: [], resumo: { total: 1, confirmadas: 1, incertas: [], itens: [{ nome: 'A', estado: 'feito' }] } };

test('ecrã de estado: a hora do estado vai ao lado do modo (e já não dentro do contexto)', () => {
    const iso = '2026-11-29T14:03:22Z';
    const esperada = new Date(iso).toLocaleTimeString('pt-PT');
    const q = semCor(render(h(EcraEstado, { colunas: 80, linhas: 24, modo: 'simulacao', versao: '2.0.124', dados: { ...estado, resumo: { ...estado.resumo, atualizadoEm: iso } } })).lastFrame()).split('\n')[0];
    assert.match(q, new RegExp(`Estado\\s+simulação ● ${esperada.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
    assert.doesNotMatch(q, new RegExp(`Estado · ${esperada}`));
});

test('ecrã de estado: sem registos a hora diz «sem registos» ao lado do modo', () => {
    const q = semCor(render(h(EcraEstado, { colunas: 80, linhas: 24, modo: 'simulacao', versao: '1', dados: { ...estado, resumo: { ...estado.resumo, atualizadoEm: null } } })).lastFrame()).split('\n')[0];
    assert.match(q, /simulação ● sem registos$/);
});
