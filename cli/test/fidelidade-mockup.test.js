import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R139: o que a captura do dono no Terminal do Mac mostrou diferente do mockup 2.ª versão, medido nos estilos do próprio
// mockup (ecrã 2): `simulação ●` é todo da cor do aviso e sem negrito; a barra da faixa tem 3 px (3/8 de célula, `▍`),
// a contagem é secundária e o título é negrito na cor do estado; o cabeçalho tem `✦` e `v2.0.x`.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { EtiquetaModo, FaixaVeredicto } = await import('../src/componentes.js');
const { Ecra } = await import('../src/ecra.js');
const { SIMBOLOS } = await import('../src/tema.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const AVISO = '\u001B[38;2;235;203;134m';
const ERRO = '\u001B[38;2;238;156;160m';
const SECUNDARIO = '\u001B[38;2;143;141;149m';
const IDENTIDADE = '\u001B[38;2;185;180;242m';
const NEGRITO = '\u001B[1m';

test('modo: o texto «simulação» e o ponto são da cor do aviso, sem negrito (mockup: classe ca, peso 400)', () => {
    const q = render(h(EtiquetaModo, { modo: 'simulacao' })).lastFrame();
    assert.ok(q.includes(`${AVISO}simulação`), 'o texto na cor do aviso');
    assert.ok(q.includes(`${AVISO}●`), 'o ponto na cor do aviso');
    assert.ok(!q.includes(NEGRITO), 'sem negrito');
    assert.equal(semCor(q), 'simulação ●');
});

test('modo: «gravação real» e o ponto são da cor do erro, sem negrito', () => {
    const q = render(h(EtiquetaModo, { modo: 'gravacao' })).lastFrame();
    assert.ok(q.includes(`${ERRO}gravação real`), 'o texto na cor do erro');
    assert.ok(q.includes(`${ERRO}●`));
    assert.ok(!q.includes(NEGRITO), 'sem negrito');
});

test('símbolos: a faixa usa ▍ (3/8 de célula, como os 3 px do mockup) e os avisos curtos continuam com ▎', () => {
    assert.equal(SIMBOLOS.barraFaixa, '▍');
    assert.equal(SIMBOLOS.barraAviso, '▎');
});

test('faixa: a barra é ▍ na cor do estado; o título vai a negrito na cor do estado; a contagem é secundária', () => {
    const q = render(h(FaixaVeredicto, { tom: 'sucesso', titulo: 'Tudo certo', texto: '5 de 5 simuladas', contagem: '6/6', largura: 60 })).lastFrame();
    const limpa = semCor(q);
    assert.equal(limpa.length, 60, 'a faixa ocupa a largura toda');
    assert.match(limpa, /^▍ Tudo certo · 5 de 5 simuladas\s+6\/6 $/);
    assert.ok(!limpa.includes('▎'), 'já não há ▎ na faixa');
    assert.ok(q.includes('\u001B[38;2;169;216;160m▍'), '▍ na cor do estado');
    assert.ok(/\u001B\[1m[^]*Tudo certo/.test(q) && q.includes('\u001B[38;2;169;216;160m') , 'título a negrito');
    assert.ok(q.includes(`${SECUNDARIO}6/6`), 'contagem em secundário');
});

test('faixa: sem título continua a aceitar só o texto (como até agora)', () => {
    const limpa = semCor(render(h(FaixaVeredicto, { tom: 'info', texto: 'x', contagem: '1', largura: 20 })).lastFrame());
    assert.equal(limpa.length, 20);
    assert.match(limpa, /^▍ x\s+1 $/);
});

test('faixa: com título e texto compridos corta-se o texto e a contagem fica sempre visível', () => {
    const limpa = semCor(render(h(FaixaVeredicto, { tom: 'aviso', titulo: 'Atenção', texto: 'y'.repeat(200), contagem: '2/6', largura: 50 })).lastFrame());
    assert.equal(limpa.length, 50);
    assert.match(limpa, /^▍ Atenção · y+…\s+2\/6 $/);
});

test('cabeçalho: ✦ na cor da identidade antes do nome e «v» antes da versão (mockup, ecrã 2)', () => {
    const q = render(h(Ecra, { colunas: 80, linhas: 24, modo: 'simulacao', nome: 'UC-Sniper', versao: '2.0.139', contexto: 'Estado', teclas: 'q sai' }, h(Text, null, 'corpo'))).lastFrame();
    const linha = semCor(q).split('\n')[0];
    assert.match(linha, /^ ✦ UC-Sniper v2\.0\.139\s/);
    assert.ok(q.includes(`${IDENTIDADE}✦`), '✦ na identidade');
});
