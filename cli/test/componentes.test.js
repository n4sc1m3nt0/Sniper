import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';
import { modoDeTamanho, TEMA, SIMBOLOS } from '../src/tema.js';
import { EtiquetaModo, Painel, BarraProgresso, ListaEstados, etiquetaDoModo, aspetoDoEstado } from '../src/componentes.js';

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const quadro = elemento => semCor(render(elemento).lastFrame());

test('tema: as cores e os símbolos são os do DESIGN-CLI (R119: sem fundo próprio, sete papéis)', () => {
    assert.equal(TEMA.fundo, undefined);
    assert.equal(TEMA.identidade, '#B9B4F2');
    assert.equal(TEMA.aviso, '#EBCB86');
    assert.equal(TEMA.erro, '#EE9CA0');
    assert.deepEqual(
        [SIMBOLOS.feito, SIMBOLOS.falhou, SIMBOLOS.incerto, SIMBOLOS.porFazer],
        ['✔', '✖', '▲', '○']
    );
});

test('tamanho: duas colunas a partir de 100, uma entre 70 e 99, compacto abaixo de 70 ou de 20 linhas', () => {
    assert.equal(modoDeTamanho(120, 30), 'duas-colunas');
    assert.equal(modoDeTamanho(100, 20), 'duas-colunas');
    assert.equal(modoDeTamanho(99, 24), 'uma-coluna');
    assert.equal(modoDeTamanho(70, 20), 'uma-coluna');
    assert.equal(modoDeTamanho(69, 24), 'compacto');
    assert.equal(modoDeTamanho(120, 19), 'compacto');
    assert.equal(modoDeTamanho(60, 20), 'compacto');
});

test('etiqueta do modo: simulação e gravação real, nunca outra coisa', () => {
    assert.match(quadro(h(EtiquetaModo, { modo: 'simulacao' })), /simulação ●/);
    assert.match(quadro(h(EtiquetaModo, { modo: 'gravacao' })), /gravação real ●/);
    assert.throws(() => etiquetaDoModo('talvez'), /modo/i);
    assert.throws(() => etiquetaDoModo(undefined), /modo/i);
    assert.doesNotMatch(quadro(h(EtiquetaModo, { modo: 'talvez' })), /simulação|gravação/i, 'um modo desconhecido nunca se desenha');
});

test('barra de progresso: cheia e vazia proporcionais, com o número ao lado', () => {
    assert.equal(quadro(h(BarraProgresso, { valor: 3, total: 5, largura: 10 })).trim(), '━━━━━━╌╌╌╌ 3/5');
    assert.equal(quadro(h(BarraProgresso, { valor: 0, total: 5, largura: 10 })).trim(), '╌╌╌╌╌╌╌╌╌╌ 0/5');
    assert.equal(quadro(h(BarraProgresso, { valor: 9, total: 5, largura: 10 })).trim(), '━━━━━━━━━━ 5/5');
    assert.equal(quadro(h(BarraProgresso, { valor: 0, total: 0, largura: 10 })).trim(), '╌╌╌╌╌╌╌╌╌╌ 0/0');
});

test('lista de estados: símbolo por estado e o incerto manda confirmar à mão', () => {
    const texto = quadro(h(ListaEstados, {
        itens: [
            { nome: 'Análise Matemática I', estado: 'feito' },
            { nome: 'Física', estado: 'falhou', detalhe: 'sem vaga' },
            { nome: 'Programação', estado: 'incerto' },
            { nome: 'Álgebra', estado: 'porFazer' }
        ]
    }));
    assert.match(texto, /✔ Análise Matemática I/);
    assert.match(texto, /✖ Física.*sem vaga/);
    assert.match(texto, /▲ Programação.*confirmar à mão/);
    assert.match(texto, /○ Álgebra/);
    assert.throws(() => aspetoDoEstado('quase'), /estado/i);
    assert.equal(quadro(h(ListaEstados, { itens: [{ nome: 'X', estado: 'quase' }] })).trim(), '', 'um estado desconhecido nunca se desenha');
});

test('painel: borda arredondada e título', () => {
    const texto = quadro(h(Painel, { titulo: 'Inscrições', largura: 30 }, h(BarraProgresso, { valor: 1, total: 2, largura: 10 })));
    assert.match(texto, /╭/);
    assert.match(texto, /╯/);
    assert.match(texto, /Inscrições/);
    assert.match(texto, /━━━━━╌╌╌╌╌ 1\/2/);
});
