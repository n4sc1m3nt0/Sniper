import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Com cor forçada vê-se que nenhum fundo é pintado: força-se antes de carregar o Ink (cada ficheiro corre num processo próprio).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { Ecra } = await import('../src/ecra.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const TAMANHOS = [[60, 20], [80, 24], [120, 30]];

for (const [colunas, linhas] of TAMANHOS) {
    test(`ecrã ${colunas}x${linhas}: ocupa o terminal inteiro sem pintar fundo, com modo, contexto e barra de estado`, () => {
        const { lastFrame } = render(h(Ecra, {
            colunas, linhas, modo: 'simulacao', nome: 'Inscrições', versao: '2.0.102', contexto: 'Estado'
        }, h(Text, null, 'corpo do ecrã')));
        const crua = lastFrame().split('\n');
        assert.equal(crua.length, linhas, 'tantas linhas como o terminal');
        crua.forEach((linha, i) => {
            assert.ok(semCor(linha).length <= colunas, `a linha ${i + 1} não passa da largura do terminal`);
            assert.ok(!linha.startsWith('\u001B[48;'), `a linha ${i + 1} não começa pintada: usa o fundo do terminal`);
            assert.ok(!/\u001B\[48;/.test(linha), `a linha ${i + 1} não pinta fundo (o modo é um ponto de cor, não um bloco)`);
        });
        const texto = semCor(lastFrame());
        assert.match(texto, /Inscrições/);
        assert.match(texto, /2\.0\.102/);
        assert.match(texto, /simulação ●/);
        assert.match(texto, /Estado/);
        assert.match(texto, /corpo do ecrã/);
        assert.match(semCor(crua[1]), new RegExp(`^ ━{9}─{${colunas - 11}} ?$`), 'por baixo do cabeçalho: o troço ━━━━━━━━━ (9 colunas) e depois ─ até ao fim');
        assert.match(semCor(crua[linhas - 1]), /\? ajuda · d detalhes · : comandos/);
    });
}

test('ecrã: a gravação real aparece sempre no cabeçalho', () => {
    const { lastFrame } = render(h(Ecra, { colunas: 80, linhas: 24, modo: 'gravacao', nome: 'Inscrições', versao: '2.0.102', contexto: 'Dia D' }, h(Text, null, 'x')));
    assert.match(semCor(lastFrame()), /gravação real ●/);
});

test('ecrã: sem modo não desenha nada (o modo é obrigatório em todos os ecrãs)', () => {
    const { lastFrame } = render(h(Ecra, { colunas: 80, linhas: 24, nome: 'Inscrições', versao: '1', contexto: 'y' }, h(Text, null, 'corpo')));
    assert.equal(semCor(lastFrame() ?? '').trim(), '');
});

test('ecrã: o modo compacto não mostra o painel de ajuda e o normal mostra', () => {
    const comAjuda = { colunas: 100, linhas: 30, modo: 'simulacao', nome: 'N', versao: '1', contexto: 'C', ajuda: 'Porque a lista vem da página real.' };
    assert.match(semCor(render(h(Ecra, comAjuda, h(Text, null, 'x'))).lastFrame()), /Porquê isto\?/);
    const compacto = { ...comAjuda, colunas: 60, linhas: 20 };
    assert.doesNotMatch(semCor(render(h(Ecra, compacto, h(Text, null, 'x'))).lastFrame()), /Porquê isto\?/);
});
