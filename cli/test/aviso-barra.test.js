import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AvisoCurto } = await import('../src/componentes.js');
const { SIMBOLOS } = await import('../src/tema.js');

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
