import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AvisoCurto } = await import('../src/componentes.js');
const { SIMBOLOS } = await import('../src/tema.js');
const { EcraEstado } = await import('../src/ecra-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const AMARELO = '235;203;134';
const ROSA = '238;156;160';

test('símbolos: a barra dos avisos curtos é ▎', () => {
    assert.equal(SIMBOLOS.barraAviso, '▎');
});

test('aviso curto: uma barra ▎ à esquerda na cor do tom, sem moldura, numa linha só', () => {
    const q = render(h(AvisoCurto, { texto: 'Falta a palavra-passe', largura: 40 })).lastFrame();
    assert.equal(semCor(q), '▎ Falta a palavra-passe');
    assert.ok(q.includes(`\u001B[38;2;${AMARELO}m▎`), 'amarelo por omissão');
    const erro = render(h(AvisoCurto, { tom: 'erro', texto: 'x' })).lastFrame();
    assert.ok(erro.includes(`\u001B[38;2;${ROSA}m▎`), 'rosa no erro');
    assert.throws(() => AvisoCurto({ tom: 'quase', texto: 'x' }), /tom desconhecido/, 'um tom desconhecido nunca se desenha');
});

test('aviso curto: um texto comprido corta-se numa linha em vez de partir o ecrã', () => {
    const q = render(h(AvisoCurto, { texto: 'a'.repeat(200), largura: 30 })).lastFrame();
    assert.equal(q.split('\n').length, 1);
    assert.ok(semCor(q).startsWith('▎ aaa'), 'desenha mesmo o aviso (não passa por não desenhar nada)');
    assert.ok(semCor(q).length <= 30);
});

const dados = incertas => ({
    erro: null,
    registo: [],
    resumo: {
        total: 3, confirmadas: 1, incertas, atualizadoEm: '2026-11-29T14:03:22Z',
        itens: [{ nome: 'Cálculo', estado: incertas.length ? 'incerto' : 'feito' }]
    }
});

test('ecrã de estado: o aviso das incertas usa a barra ▎ no lugar do ▲ e mantém o texto', () => {
    const q = render(h(EcraEstado, { colunas: 80, linhas: 24, modo: 'simulacao', versao: '2.0.124', dados: dados(['Cálculo']) })).lastFrame();
    const linha = semCor(q).split('\n').find(l => l.includes('incerta(s)'));
    assert.match(linha, /^ ▎ 1 incerta\(s\): Cálculo · confirmar à mão no InforEstudante/);
    assert.ok(q.includes(`\u001B[38;2;${AMARELO}m▎`));
});

test('ecrã de estado: a barra de progresso fica partida quando há incertas e inteira quando não há', () => {
    const com = semCor(render(h(EcraEstado, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '1', dados: dados(['Cálculo']) })).lastFrame());
    assert.match(com, /1\/3 · 1 incerta\b/);
    const sem = semCor(render(h(EcraEstado, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '1', dados: dados([]) })).lastFrame());
    assert.match(sem, /1\/3(?! ·)/);
    assert.doesNotMatch(sem, /\d\/3 · \d+ incerta/, 'sem incertas não há nota ao lado do número');
});
