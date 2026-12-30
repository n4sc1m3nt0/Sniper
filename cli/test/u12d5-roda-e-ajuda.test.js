import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';

// R323 (U12d-5, D268, D306): a roda percorre a lista do ecrã como ↑↓ (Estado, Detalhes, Configurações, Turmas), onde estiver o rato; nada de modificadores,
// nada nos outros ecrãs, nada com a pergunta de saída aberta; e a ajuda diz que há rato (só quando o rato está ligado).
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { FluxoTurmas } = await import('../src/ecra-escolher-turmas.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { acaoDaRoda } = await import('../src/clique.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const roda = (direcao, extra = {}) => ({ tipo: 'roda', direcao, x: 10, y: 10, shift: false, alt: false, ctrl: false, ...extra });
const proposta = { erro: null, grupos: [{ indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6'] }, { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }], jaPreenchidas: 0 };
const PROPS = { escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => proposta };
const BAIXO = '\u001B[B';

test('acaoDaRoda: cima dá -1 e baixo dá +1 nos ecrãs com lista; esquerda, direita, modificadores, outros ecrãs e lixo dão nada', () => {
    for (const ecra of [null, 'detalhes', 'configuracoes', 'turmas']) {
        assert.equal(acaoDaRoda({ evento: roda('cima'), ecra }), -1, String(ecra));
        assert.equal(acaoDaRoda({ evento: roda('baixo'), ecra }), 1, String(ecra));
    }
    for (const evento of [roda('esquerda'), roda('direita'), roda('cima', { shift: true }), roda('cima', { alt: true }), roda('baixo', { ctrl: true }),
        { ...roda('baixo'), tipo: 'carrega' }, { ...roda('baixo'), tipo: 'movimento' }, undefined, null, {}, 'x']) {
        assert.equal(acaoDaRoda({ evento, ecra: null }), null, JSON.stringify(evento));
    }
    for (const ecra of ['ajuda', 'paleta', 'ensaio', 'credenciais', 'arranque', 'boas-vindas', 'automacao', 'configurar', undefined]) assert.equal(acaoDaRoda({ evento: roda('baixo'), ecra }), null, String(ecra));
    assert.equal(acaoDaRoda(undefined), null);
});

async function montar(abrir) {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const instancia = render(h(App, { ...PROPS_DAS_CONFIGURACOES, rato, ...PROPS }));
    await esperar();
    const premir = async t => { instancia.stdin.write(t); await esperar(); };
    if (abrir === 't') await abrirTurmas(premir); // R325 (U15b): pelas Configurações
    else if (abrir) await premir(abrir);
    // espera que o ecrã mude, e não um tempo fixo: num computador lento, 40 ms não chegam para desenhar (R596)
    const eMuda = async fazer => { const antes = instancia.lastFrame(); fazer(); for (let i = 0; i < 100 && instancia.lastFrame() === antes; i += 1) await esperar(20); await esperar(); };
    return { instancia, rodar: async (...direcoes) => { for (const d of direcoes) { ouvinte(roda(d)); await esperar(); } }, rodarEMudar: async (...direcoes) => { for (const d of direcoes) await eMuda(() => ouvinte(roda(d))); }, teclar: async (n = 1) => { for (let i = 0; i < n; i += 1) await eMuda(() => instancia.stdin.write(BAIXO)); } };
}

for (const [nome, tecla] of [['Estado', null], ['Detalhes', 'd'], ['Configurações', 'c'], ['Turmas', 't']]) {
    test(`${nome}: duas voltas da roda para baixo dão o quadro de carregar ↓ duas vezes; para cima do topo não muda nada`, async () => {
        const a = await montar(tecla);
        const topo = a.instancia.lastFrame();
        await a.rodar('cima');
        assert.equal(a.instancia.lastFrame(), topo, 'no topo a roda para cima não faz nada');
        await a.rodarEMudar('baixo', 'baixo');
        const porRoda = a.instancia.lastFrame();
        await a.rodarEMudar('cima', 'cima');
        assert.equal(a.instancia.lastFrame(), topo, 'a roda para cima volta ao topo');
        cleanup();
        const b = await montar(tecla);
        await b.teclar(2);
        const porTecla = b.instancia.lastFrame();
        cleanup();
        assert.notEqual(porRoda, topo);
        assert.equal(porRoda, porTecla);
    });
}

test('Turmas: a roda nunca marca nem avança; o Espaço depois marca a turma onde parou', async () => {
    const a = await montar('t');
    await a.rodar('baixo', 'baixo', 'baixo');
    assert.doesNotMatch(a.instancia.lastFrame(), /◉/);
    a.instancia.stdin.write(' ');
    await esperar();
    assert.match(a.instancia.lastFrame().split('\n').find(l => l.includes('TP4')), /◉/);
    cleanup();
});

test('na ajuda a roda não faz nada', async () => {
    const a = await montar('?');
    const antes = a.instancia.lastFrame();
    await a.rodar('baixo', 'baixo');
    assert.equal(a.instancia.lastFrame(), antes);
    cleanup();
});

test('FluxoTurmas: a roda não faz nada com a pergunta de saída aberta; fechado o ecrã o ouvinte desaparece', async () => {
    const rodaRef = { current: null };
    let saiu = 0;
    const instancia = render(h(FluxoTurmas, { modo: 'simulacao', hora: '14:32', proposta, colunas: 100, linhas: 30, rodaRef, gravar: () => ({ gravadas: 1 }), aoSair: () => { saiu += 1; } }));
    await esperar();
    for (const t of [' ', '\r', '\u001B']) { instancia.stdin.write(t); await esperar(); }
    const pergunta = instancia.lastFrame();
    assert.match(pergunta, /Enter/);
    rodaRef.current(1);
    await esperar();
    assert.equal(instancia.lastFrame(), pergunta);
    assert.equal(saiu, 0);
    for (const mau of [0, 2, Number.NaN, undefined, '1']) { rodaRef.current(mau); await esperar(); }
    assert.equal(instancia.lastFrame(), pergunta);
    instancia.unmount();
    assert.equal(rodaRef.current, null);
    cleanup();
});

test('a ajuda diz que há rato só com o rato ligado, e sem mentir sobre o que ele faz', async () => {
    const com = render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 30, comRato: true }));
    await esperar();
    const quadro = com.lastFrame();
    assert.match(quadro, /rato/i);
    assert.match(quadro, /roda/i);
    const linhaDoRato = quadro.split('\n').filter(l => /rato/i.test(l) || /percorre/.test(l)).join(' ');
    assert.doesNotMatch(linhaDoRato, /grava|confirma|marca|sai/i, 'o rato não promete o que só o teclado faz');
    cleanup();
    const sem = render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 30 }));
    await esperar();
    assert.doesNotMatch(sem.lastFrame(), /rato/i);
    cleanup();
});

test('a ajuda cabe no tamanho mínimo com a linha do rato (80×24) e continua a caber a 100×30', async () => {
    for (const [colunas, linhas] of [[80, 24], [100, 30]]) {
        const a = render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas, linhas, comRato: true }));
        await esperar();
        const quadro = a.lastFrame().split('\n');
        assert.ok(quadro.length <= linhas, `${colunas}×${linhas}: ${quadro.length} linhas`);
        assert.ok(quadro.every(l => [...l].length <= colunas), 'nenhuma linha passa da largura');
        cleanup();
    }
});

test('Turmas e Configurações: a roda para lá do fim pára no fim, como ↓ (sem dar a volta nem sair da lista)', async () => {
    for (const tecla of ['t', 'c']) {
        const a = await montar(tecla);
        await a.rodar(...Array(8).fill('baixo'));
        const porRoda = a.instancia.lastFrame();
        cleanup();
        const b = await montar(tecla);
        await b.teclar(8);
        assert.equal(porRoda, b.instancia.lastFrame(), tecla);
        cleanup();
    }
});

test('na App com o rato ligado a ajuda `?` fala do rato; sem rato não', async () => {
    const com = await montar('?');
    assert.match(com.instancia.lastFrame(), /Rato/);
    cleanup();
    const instancia = render(h(App, { ...PROPS }));
    await esperar();
    instancia.stdin.write('?');
    await esperar();
    assert.doesNotMatch(instancia.lastFrame(), /Rato/);
    cleanup();
});
