import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// A cor só existe com cor forçada antes de carregar o Ink (cada ficheiro corre num processo próprio).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EtiquetaModo } = await import('../src/componentes.js');

const AMARELO = '\u001B[48;2;235;203;134m';
const VERMELHO = '\u001B[48;2;238;156;160m';

test('etiqueta do modo: simulação em fundo amarelo e gravação real em fundo vermelho', () => {
    const simulacao = render(h(EtiquetaModo, { modo: 'simulacao' })).lastFrame();
    const gravacao = render(h(EtiquetaModo, { modo: 'gravacao' })).lastFrame();
    assert.ok(simulacao.includes(AMARELO) && !simulacao.includes(VERMELHO), 'simulação: só amarelo');
    assert.ok(gravacao.includes(VERMELHO) && !gravacao.includes(AMARELO), 'gravação real: só vermelho');
});
