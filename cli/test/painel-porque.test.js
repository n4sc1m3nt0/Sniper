import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { lerArgumentos } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Dados inventados.
const ucs = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [`UC${String(i).padStart(2, '0')}`, { uc: `UC${i}`, fase: i === 3 ? 'incerta' : 'pendente', sucesso: false }]));
const dadosDe = n => ({ erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: ucs(n) }), registo: ['10:00:01 arranque'] });
const props = (colunas, linhas, extra = {}) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.108', dados: dadosDe(4), ...extra });

test('argumentos: --compact já não existe (T7, D182)', () => {
    assert.match(lerArgumentos(['--compact']).erro, /já não existe/, 'desde a T7 (D182)');
    assert.match(lerArgumentos(['--modo', 'gravacao', '--compact', '--estado', 'x.json']).erro, /já não existe/);
    assert.match(lerArgumentos(['--compacto']).erro, /Argumento desconhecido/);
});
