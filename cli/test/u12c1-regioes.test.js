import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h, createRef } from 'react';
import { Box, Text } from 'ink';

// R313 (U12c-1, D268): a base das regiões clicáveis. (1) `regiaoEm`: dado um ponto do rato (colunas e linhas a partir de 1) diz que região o cobre;
// (2) `posicaoAbsoluta`: a posição de um nó do Ink NO ECRÃ (o Ink só dá a do pai), provada contra o que fica mesmo desenhado.
// Nada aqui faz um clique ter efeito: só mede e responde «que região é?».
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { regiaoEm, posicaoAbsoluta } = await import('../src/regioes.js');

const r = (id, x, y, largura, altura) => ({ id, x, y, largura, altura });
const esperar = (ms = 30) => new Promise(resolver => setTimeout(resolver, ms));

test('regiaoEm: dentro, nos cantos e fora (a esquerda e o topo entram, a direita e o fundo não)', () => {
    const regioes = [r('a', 5, 3, 10, 2)]; // colunas 5..14, linhas 3..4
    assert.equal(regiaoEm(regioes, 5, 3)?.id, 'a', 'canto de cima à esquerda');
    assert.equal(regiaoEm(regioes, 14, 4)?.id, 'a', 'canto de baixo à direita');
    assert.equal(regiaoEm(regioes, 4, 3), null, 'uma coluna antes');
    assert.equal(regiaoEm(regioes, 15, 3), null, 'uma coluna depois');
    assert.equal(regiaoEm(regioes, 5, 2), null, 'uma linha antes');
    assert.equal(regiaoEm(regioes, 5, 5), null, 'uma linha depois');
});

test('regiaoEm: com sobreposição ganha a última (a de cima); sem regiões ou com lixo dá null sem lançar', () => {
    const regioes = [r('fundo', 1, 1, 20, 10), r('cima', 5, 5, 3, 1)];
    assert.equal(regiaoEm(regioes, 6, 5)?.id, 'cima');
    assert.equal(regiaoEm(regioes, 6, 6)?.id, 'fundo');
    assert.equal(regiaoEm([], 1, 1), null);
    assert.equal(regiaoEm(undefined, 1, 1), null);
    assert.equal(regiaoEm(regioes, Number.NaN, 5), null);
    assert.equal(regiaoEm([null, { id: 'x' }, r('v', 1, 1, 0, 1), r('n', 1, 1, -5, 1), r('h', 1, 1, 3, 0)], 1, 1), null, 'regiões inválidas ou vazias nunca acertam');
});

test('posicaoAbsoluta: um nó aninhado com padding, borda e margem fica onde o texto aparece no quadro', async () => {
    const alvos = { a: createRef(), b: createRef(), c: createRef() };
    const arvore = h(Box, { flexDirection: 'column', paddingX: 2, paddingTop: 1 },
        h(Text, null, 'cabeçalho'),
        h(Box, { borderStyle: 'single', marginLeft: 3, marginTop: 1, paddingLeft: 2, flexDirection: 'column' },
            h(Box, { ref: alvos.a, alignSelf: 'flex-start' }, h(Text, null, 'ALFA')),
            h(Box, { ref: alvos.b, marginTop: 1, alignSelf: 'flex-start' }, h(Text, null, 'BETA'))),
        h(Box, { ref: alvos.c, marginLeft: 7, alignSelf: 'flex-start' }, h(Text, null, 'GAMA')));
    const instancia = render(arvore);
    await esperar();
    const linhas = instancia.lastFrame().split('\n');
    for (const [nome, texto] of [['a', 'ALFA'], ['b', 'BETA'], ['c', 'GAMA']]) {
        const pos = posicaoAbsoluta(alvos[nome].current);
        const y = linhas.findIndex(l => l.includes(texto)) + 1;
        const x = linhas[y - 1].indexOf(texto) + 1;
        assert.deepEqual([pos.x, pos.y], [x, y], `o nó ${nome} (${texto}) está onde o texto foi desenhado`);
        assert.equal(pos.largura, texto.length);
        assert.equal(pos.altura, 1);
    }
    cleanup();
});

test('posicaoAbsoluta: uma referência vazia ou sem nó dá null sem lançar', () => {
    assert.equal(posicaoAbsoluta(null), null);
    assert.equal(posicaoAbsoluta(undefined), null);
    assert.equal(posicaoAbsoluta({}), null);
    assert.equal(posicaoAbsoluta({ yogaNode: null }), null);
    const quebrado = { yogaNode: { getComputedLayout: () => { throw new Error('de propósito'); } } };
    assert.equal(posicaoAbsoluta(quebrado), null, 'um nó que lança nunca derruba a app');
    const antepassadoQuebrado = { yogaNode: { getComputedLayout: () => ({ left: 0, top: 0, width: 1, height: 1 }) }, parentNode: quebrado };
    assert.equal(posicaoAbsoluta(antepassadoQuebrado), null, 'nem um antepassado que lança');
});
