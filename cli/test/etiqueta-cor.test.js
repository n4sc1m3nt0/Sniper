import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// A cor só existe com cor forçada antes de carregar o Ink (cada ficheiro corre num processo próprio).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EtiquetaModo } = await import('../src/componentes.js');

const PONTO_AMARELO = '\u001B[38;2;235;203;134m●';
const PONTO_ROSA = '\u001B[38;2;238;156;160m●';

test('etiqueta do modo: ponto amarelo na simulação e ponto rosa na gravação real, sem bloco de fundo', () => {
    const simulacao = render(h(EtiquetaModo, { modo: 'simulacao' })).lastFrame();
    const gravacao = render(h(EtiquetaModo, { modo: 'gravacao' })).lastFrame();
    assert.ok(simulacao.includes(PONTO_AMARELO) && !simulacao.includes(PONTO_ROSA), 'simulação: só o ponto amarelo');
    assert.ok(gravacao.includes(PONTO_ROSA) && !gravacao.includes(PONTO_AMARELO), 'gravação real: só o ponto rosa');
    assert.ok(!simulacao.includes('\u001B[48;') && !gravacao.includes('\u001B[48;'), 'nenhum fundo pintado');
});
