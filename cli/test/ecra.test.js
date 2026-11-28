import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// O fundo pintado só existe com cor: força-se antes de carregar o Ink (cada ficheiro corre num processo próprio).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { Ecra } = await import('../src/ecra.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const FUNDO = '\u001B[48;2;22;24;29m';
const BARRA = '\u001B[48;2;34;38;46m';
const TAMANHOS = [[60, 20], [80, 24], [120, 30]];

for (const [colunas, linhas] of TAMANHOS) {
    test(`ecrã ${colunas}x${linhas}: o fundo ocupa o terminal inteiro, com modo, contexto e barra de estado`, () => {
        const { lastFrame } = render(h(Ecra, {
            colunas, linhas, modo: 'simulacao', nome: 'Inscrições', versao: '2.0.102', contexto: 'Estado'
        }, h(Text, null, 'corpo do ecrã')));
        const crua = lastFrame().split('\n');
        assert.equal(crua.length, linhas, 'tantas linhas como o terminal');
        crua.forEach((linha, i) => {
            assert.equal(semCor(linha).length, colunas, `a linha ${i + 1} é tão larga como o terminal`);
            const ultima = i === linhas - 1;
            assert.ok(linha.startsWith(ultima ? BARRA : FUNDO), `a linha ${i + 1} começa pintada com ${ultima ? 'a barra de estado' : 'o fundo'}`);
        });
        const texto = semCor(lastFrame());
        assert.match(texto, /Inscrições/);
        assert.match(texto, /2\.0\.102/);
        assert.match(texto, /SIMULAÇÃO/);
        assert.match(texto, /Estado/);
        assert.match(texto, /corpo do ecrã/);
        assert.match(crua[linhas - 1], /\? ajuda · d detalhes · : comandos/);
    });
}

test('ecrã: a gravação real aparece sempre no cabeçalho', () => {
    const { lastFrame } = render(h(Ecra, { colunas: 80, linhas: 24, modo: 'gravacao', nome: 'Inscrições', versao: '2.0.102', contexto: 'Dia D' }, h(Text, null, 'x')));
    assert.match(semCor(lastFrame()), /GRAVAÇÃO REAL/);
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
