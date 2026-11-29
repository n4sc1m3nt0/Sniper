import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { BarraProgresso } = await import('../src/componentes.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const COR = { verde: '169;216;160', amarelo: '235;203;134', lilas: '185;180;242', cinza: '143;141;149' };
const pintado = (quadro, cor, texto) => quadro.includes(`\u001B[38;2;${cor}m${texto}`);
const barra = props => render(h(BarraProgresso, { largura: 10, ...props })).lastFrame();

test('barra partida: com uma incerta, as confirmadas vão a verde, a incerta a amarelo e o resto vazio', () => {
    const q = barra({ valor: 3, incertas: 1, total: 5 });
    assert.match(semCor(q), /^━{8}╌{2} 3\/5/, 'seis células confirmadas e duas incertas, na mesma barra');
    assert.ok(pintado(q, COR.verde, '━━━━━━'), 'as confirmadas a verde');
    assert.ok(pintado(q, COR.amarelo, '━━'), 'a incerta a amarelo');
    assert.ok(pintado(q, COR.cinza, '╌╌'), 'o resto vazio a cinzento');
});

test('barra partida: o número diz quantas incertas há (não depende só da cor)', () => {
    assert.match(semCor(barra({ valor: 3, incertas: 1, total: 5 })), /3\/5 · 1 incerta\b/);
    assert.match(semCor(barra({ valor: 2, incertas: 2, total: 5 })), /2\/5 · 2 incertas/);
});

test('barra partida: uma incerta nunca desaparece por arredondamento (1 em 50) nem numa barra cheia', () => {
    const pequena = barra({ valor: 0, incertas: 1, total: 50 });
    assert.match(semCor(pequena), /^━╌{9} 0\/50/, 'pelo menos uma célula amarela');
    assert.ok(pintado(pequena, COR.amarelo, '━'));
    const cheia = barra({ valor: 49, incertas: 1, total: 50 });
    assert.match(semCor(cheia), /^━{10} 49\/50/);
    assert.ok(pintado(cheia, COR.amarelo, '━'), 'a última célula é amarela, mesmo com 49 em 50 confirmadas');
    assert.ok(pintado(cheia, COR.verde, '━━━━━━━━━'));
});

test('barra partida: sem incertas a barra fica como era (lilás, sem texto extra)', () => {
    const q = barra({ valor: 3, total: 5 });
    assert.equal(semCor(q).trim(), '━━━━━━╌╌╌╌ 3/5');
    assert.ok(pintado(q, COR.lilas, '━━━━━━'));
    assert.ok(!q.includes(COR.amarelo));
    assert.equal(semCor(barra({ valor: 3, incertas: 0, total: 5 })).trim(), '━━━━━━╌╌╌╌ 3/5');
});

test('barra partida: valores fora de sítio não estragam a barra (mais incertas do que o que falta, negativas, total 0)', () => {
    assert.equal(semCor(barra({ valor: 4, incertas: 9, total: 5 })).trim(), '━━━━━━━━━━ 4/5 · 1 incerta');
    assert.equal(semCor(barra({ valor: 2, incertas: -3, total: 5 })).trim(), '━━━━╌╌╌╌╌╌ 2/5');
    assert.equal(semCor(barra({ valor: 0, incertas: 2, total: 0 })).trim(), '╌╌╌╌╌╌╌╌╌╌ 0/0');
});
