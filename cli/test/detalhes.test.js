import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraEstado } = await import('../src/ecra-estado.js');
const { AppEstado } = await import('../src/app-estado.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Dados inventados.
const MOTIVO = 'clicou em Gravar sem confirmação e a lista não mostra a turma escolhida nem outra qualquer';
const estadoDe = n => ({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: Object.fromEntries(Array.from({ length: n }, (_, i) => {
    const nome = `UC${i}`;
    return [nome, i === 3 ? { uc: nome, fase: 'incerta', sucesso: false, motivo: MOTIVO, gravacoesSemConfirmacao: 1 } : { uc: nome, fase: 'pendente', sucesso: false }];
})) });
const dadosDe = n => ({ erro: null, resumo: resumoDoEstado(estadoDe(n)), registo: ['10:00:01 arranque'] });
const CAMINHOS = { estado: 'meu-estado.json', registo: 'meu.log' };
const props = (colunas, linhas, extra = {}) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.109', dados: dadosDe(5), caminhos: CAMINHOS, detalhes: true, ...extra });

for (const [colunas, linhas] of [[60, 20], [80, 24], [120, 30]]) {
    test(`detalhes ${colunas}x${linhas}: painel técnico no lugar da lista, quadro do mesmo tamanho`, () => {
        const quadro = render(h(EcraEstado, props(colunas, linhas))).lastFrame().split('\n');
        assert.equal(quadro.length, linhas);
        quadro.forEach((linha, i) => assert.ok(semCor(linha).length <= colunas, `a linha ${i + 1} não passa da largura do terminal`));
        const texto = semCor(quadro.join('\n'));
        assert.match(texto, /Detalhes técnicos/);
        assert.doesNotMatch(texto, /Por UC/);
        assert.match(texto, /fase incerta/);
        assert.match(texto, /meu-estado\.json/);
        assert.match(texto, /meu\.log/);
        assert.match(texto, /2026-11-28T10:00:00\.000Z/);
        assert.match(semCor(quadro.at(-1)), /d detalhes/, 'a barra de estado continua na última linha');
    });
}

test('detalhes: sem o pedido continua a lista normal', () => {
    const texto = semCor(render(h(EcraEstado, props(80, 24, { detalhes: false }))).lastFrame());
    assert.match(texto, /Por UC/);
    assert.doesNotMatch(texto, /Detalhes técnicos/);
});

for (const [colunas, linhas] of [[80, 24], [100, 24], [120, 30]]) test(`detalhes ${colunas}x${linhas}: com muitas UCs a incerta nunca fica fora e o quadro não cresce`, () => {
    const quadro = render(h(EcraEstado, props(colunas, linhas, { dados: dadosDe(60) }))).lastFrame().split('\n');
    assert.equal(quadro.length, linhas);
    const texto = semCor(quadro.join('\n'));
    assert.match(texto, /UC3\b/, 'a incerta continua à vista');
    assert.match(texto, /… mais/);
    assert.match(texto, /1 incerta\(s\): UC3/, 'o aviso das incertas continua no topo');
    assert.match(texto, /Registo/, 'o registo não é empurrado para fora');
    assert.match(texto, /Detalhes técnicos/, 'o título do painel não é empurrado para fora');
    assert.match(texto, /Porquê isto/, 'nem o da ajuda');
    assert.match(semCor(quadro.at(-1)), /d detalhes/, 'a barra de estado continua na última linha');
});

test('detalhes: um erro de leitura diz-se em claro', () => {
    const texto = semCor(render(h(EcraEstado, props(80, 24, { dados: { erro: 'Formato inválido em x.json', resumo: null, registo: [] } }))).lastFrame());
    assert.match(texto, /Formato inválido em x\.json/);
});

test('tecla d: mostra e esconde os detalhes, e não mexe no painel «Porquê isto?»', async () => {
    const quadro = quadroDe => semCor(quadroDe.lastFrame());
    const app = render(h(AppEstado, { ler: () => dadosDe(5), modo: 'simulacao', versao: '2.0.109', intervaloMs: 1000, caminhos: CAMINHOS }));
    try {
        assert.doesNotMatch(quadro(app), /Detalhes técnicos/);
        assert.match(quadro(app), /Porquê isto/);
        app.stdin.write('d'); await espera(40);
        assert.match(quadro(app), /Detalhes técnicos/);
        assert.match(quadro(app), /Porquê isto/, 'a ajuda não desaparece com o d');
        app.stdin.write('?'); await espera(40);
        assert.match(quadro(app), /Detalhes técnicos/, 'o ? não fecha os detalhes');
        assert.doesNotMatch(quadro(app), /Porquê isto/);
        app.stdin.write('d'); await espera(40);
        assert.doesNotMatch(quadro(app), /Detalhes técnicos/);
        assert.match(quadro(app), /Por UC/);
    } finally { app.unmount(); }
});
