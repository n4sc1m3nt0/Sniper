import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Beta D2 (decisão 20 da R440): o passo «As tuas preferências» do iA, entre a escolha das UCs e a proposta. O lançador é sempre um falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { PREFERENCIAS_INICIAIS, teclaNasPreferencias, argumentoDasPreferencias, linhasDasPreferencias } = await import('../src/preferencias-do-ia.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const BAIXO = '\u001B[B';
const DIREITA = '\u001B[C';
const ESQUERDA = '\u001B[D';
const UCS = ['UC 01000068 Análise Matemática I', 'UC 01000080 Física', 'UCs: 2'];

async function atePreferencias({ colunas = 100, linhas = 30 } = {}) {
    const f = { lancamentos: 0, pedido: null };
    const lancar = pedido => { f.lancamentos++; f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    const escolhas = [];
    let saiu = 0;
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas, linhas, lancar, aoTerminar() {}, aoSair: () => { saiu++; }, aoEscolher: c => escolhas.push(c), semMovimento: true }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir('a'); await premir(' '); await premir(ENTER); // Beta D3: vêm todas marcadas; fica só a primeira
    return { quadro, premir, f, escolhas, saiu: () => saiu };
}

const prem = (p, ...teclas) => teclas.reduce((q, t) => teclaNasPreferencias(q, t), p);

test('D2 (módulo): por omissão nenhum dia livre, tanto faz o período, almoço e sem buracos; o argumento diz isso', () => {
    assert.equal(argumentoDasPreferencias(PREFERENCIAS_INICIAIS), 'livres=;periodo=qualquer;almoco=sim;buracos=sim;edificio=nao;horas=qualquer');
    const l = linhasDasPreferencias(PREFERENCIAS_INICIAIS);
    assert.equal(l.length, 6);
    assert.deepEqual(l.map(x => x.aqui), [true, false, false, false, false, false]);
    assert.match(l[0].resposta, /›\[ \] seg/);
    assert.match(l[1].resposta, /tanto faz/);
});

test('D2 (módulo): nos dias, ←→ mexem o cursor (sem sair da semana) e o Espaço marca e desmarca; os dias ficam por ordem da semana', () => {
    let p = prem(PREFERENCIAS_INICIAIS, { esquerda: true });
    assert.equal(p.dia, 0);
    p = prem(p, { direita: true }, { direita: true }, { direita: true }, { direita: true }, { espaco: true });
    assert.deepEqual(p.livres, ['sex']);
    p = prem(p, { esquerda: true }, { esquerda: true }, { esquerda: true }, { esquerda: true }, { espaco: true });
    assert.deepEqual(p.livres, ['seg', 'sex']);
    p = prem(p, { direita: true }, { direita: true }, { direita: true }, { direita: true }, { direita: true }, { direita: true }, { direita: true });
    assert.equal(p.dia, 5);
    p = prem(p, { espaco: true });
    assert.equal(argumentoDasPreferencias(p), 'livres=seg,sex,sab;periodo=qualquer;almoco=sim;buracos=sim;edificio=nao;horas=qualquer');
    assert.match(linhasDasPreferencias(p)[0].resposta, /›\[x\] sáb/);
    p = prem(p, { espaco: true });
    assert.deepEqual(p.livres, ['seg', 'sex']);
});

test('D2 (módulo): ↑↓ mudam de pergunta sem sair das quatro; o período roda nos dois sentidos; almoço e buracos trocam', () => {
    let p = prem(PREFERENCIAS_INICIAIS, { cima: true });
    assert.equal(p.linha, 0);
    p = prem(p, { baixo: true });
    p = prem(p, { direita: true });
    assert.equal(p.periodo, 'manha');
    p = prem(p, { espaco: true });
    assert.equal(p.periodo, 'tarde');
    p = prem(p, { direita: true });
    assert.equal(p.periodo, 'noite');
    p = prem(p, { direita: true });
    assert.equal(p.periodo, 'qualquer');
    p = prem(prem(p, { esquerda: true }), { esquerda: true });
    assert.equal(p.periodo, 'tarde');
    assert.match(linhasDasPreferencias(p)[1].resposta, /à tarde/);
    p = prem(p, { baixo: true }, { esquerda: true });
    assert.equal(p.almoco, false);
    p = prem(p, { baixo: true }, { espaco: true }, { baixo: true }, { baixo: true });
    assert.equal(p.buracos, false);
    assert.equal(p.linha, 5); // R525: seis perguntas; os dois «baixo» a mais chegam à última
    assert.deepEqual(p.livres, []);
    assert.equal(argumentoDasPreferencias(p), 'livres=;periodo=tarde;almoco=nao;buracos=nao;edificio=nao;horas=qualquer');
    assert.equal(prem(p, {}), p);
});

test('D2 (ecrã): depois das UCs vem o passo das preferências; nada é lançado até ao Enter, que propõe com as respostas', async () => {
    const t = await atePreferencias();
    const q = t.quadro();
    assert.match(q, /As tuas preferências/);
    assert.match(q, /Dias sem aulas/);
    assert.match(q, /Enter propõe/);
    assert.equal(t.f.lancamentos, 1);
    await t.premir(DIREITA); await t.premir(DIREITA); await t.premir(DIREITA); await t.premir(DIREITA); await t.premir(' ');
    await t.premir(BAIXO); await t.premir(DIREITA);
    await t.premir(BAIXO); await t.premir(ESQUERDA);
    assert.match(t.quadro(), /\[x\] sex/);
    assert.match(t.quadro(), /de manhã/);
    assert.equal(t.f.lancamentos, 1);
    await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 2);
    assert.deepEqual(t.escolhas, [['01000068']]);
    assert.deepEqual(t.f.pedido.argumentos, ['--ucs', '01000068', '--preferencias', 'livres=sex;periodo=manha;almoco=nao;buracos=sim;edificio=nao;horas=qualquer']);
    assert.match(t.quadro(), /a propor/);
});

test('D2 (ecrã): o Esc volta às UCs com as marcas; o Enter seguinte volta às preferências com as respostas dadas', async () => {
    const t = await atePreferencias();
    await t.premir(BAIXO); await t.premir(DIREITA);
    await t.premir(ESC);
    assert.match(t.quadro(), /Escolher UCs/);
    assert.match(t.quadro(), /1 de 2 marcadas/);
    assert.equal(t.f.lancamentos, 1);
    await t.premir(ENTER);
    assert.match(t.quadro(), /de manhã/);
    await t.premir(ENTER);
    assert.deepEqual(t.f.pedido.argumentos, ['--ucs', '01000068', '--preferencias', 'livres=;periodo=manha;almoco=sim;buracos=sim;edificio=nao;horas=qualquer']);
});

test('D2 (ecrã): o q não faz nada; o rodapé diz as teclas; cabe em 80×24', async () => {
    const t = await atePreferencias({ colunas: 80, linhas: 24 });
    const q = t.quadro();
    assert.match(q, /↑↓ pergunta/);
    assert.match(q, /Esc volta/);
    for (const p of ['Dias sem aulas', 'Aulas', 'Almoço livre', 'Evitar buracos']) assert.match(q, new RegExp(p));
    assert.ok(q.split('\n').length <= 24);
    await t.premir('q');
    assert.equal(t.saiu(), 0); // R569 (D503)
    assert.equal(t.quadro(), q);
});
