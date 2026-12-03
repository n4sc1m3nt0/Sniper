import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppEstado } = await import('../src/app-estado.js');
const { EcraTurmas, gruposDaProposta, lerProposta } = await import('../src/ecra-turmas.js');
const { executar } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const BAIXO = '\u001B[B';
const ESC = '\u001B';

const marcador = oferta => `PREENCHER: ordena as turmas que queres (oferta: ${oferta})`;
const PROPOSTA = JSON.stringify({
    unidadesCurriculares: [
        { nome: 'Análise Matemática I', opcoes: [marcador('TP1, TP2, TP3')] },
        { nome: 'Estruturas Discretas', perfis: { TP: [marcador('TP1, TP2')], PL: [marcador('PL1, PL2')] } },
        { nome: 'Física', opcoes: ['TP1'] }
    ]
});
const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-29T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };

test('gruposDaProposta: uma UC de opções dá um grupo; perfis dá um por tipo; a já preenchida fica de fora', () => {
    const r = gruposDaProposta(PROPOSTA);
    assert.equal(r.erro, null);
    assert.deepEqual(r.grupos, [
        { indice: 0, uc: 'Análise Matemática I', tipo: null, oferta: ['TP1', 'TP2', 'TP3'] },
        { indice: 1, uc: 'Estruturas Discretas', tipo: 'TP', oferta: ['TP1', 'TP2'] },
        { indice: 1, uc: 'Estruturas Discretas', tipo: 'PL', oferta: ['PL1', 'PL2'] }
    ]);
    assert.equal(r.jaPreenchidas, 1);
});

test('gruposDaProposta: JSON ilegível ou sem UCs dá um erro em claro, sem lançar', () => {
    assert.match(gruposDaProposta('{não é json').erro, /ilegível/);
    assert.match(gruposDaProposta('{}').erro, /unidadesCurriculares/);
    assert.match(gruposDaProposta('[1]').erro, /unidadesCurriculares/);
});

test('gruposDaProposta: oferta vazia ou nomes enormes não rebentam o ecrã', () => {
    const enorme = 'X'.repeat(500);
    const r = gruposDaProposta(JSON.stringify({ unidadesCurriculares: [{ nome: enorme, opcoes: [marcador('TP1')] }, { nome: 'Vazia', opcoes: [marcador('')] }] }));
    assert.equal(r.grupos.length, 1);
    assert.ok(r.grupos[0].uc.length <= 80);
});

test('gruposDaProposta: tira turmas repetidas e limita a oferta a 30', () => {
    const muitas = Array.from({ length: 40 }, (_, i) => `T${i}`).join(', ');
    const r = gruposDaProposta(JSON.stringify({ unidadesCurriculares: [{ nome: 'A', opcoes: [marcador('TP1, TP1, TP2')] }, { nome: 'B', opcoes: [marcador(muitas)] }] }));
    assert.deepEqual(r.grupos[0].oferta, ['TP1', 'TP2']);
    assert.equal(r.grupos[1].oferta.length, 30);
});

test('lerProposta: ficheiro em falta manda correr o configurar; nunca lê um config.json', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'turmas-'));
    try {
        assert.match(lerProposta(join(pasta, 'config.proposto.json')).erro, /npm run configurar/);
        writeFileSync(join(pasta, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'CANARIO', opcoes: [marcador('TP1')] }] }));
        const r = lerProposta(join(pasta, 'config.json'));
        assert.ok(r.erro);
        assert.deepEqual(r.grupos, []);
        assert.ok(!JSON.stringify(r).includes('CANARIO'), 'o config.json nunca se lê (regra 2)');
        writeFileSync(join(pasta, 'config.proposto.json'), PROPOSTA);
        assert.equal(lerProposta(join(pasta, 'config.proposto.json')).grupos.length, 3);
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});

function ecra() {
    const a = render(h(EcraTurmas, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.113', proposta: gruposDaProposta(PROPOSTA) }));
    const quadro = () => semCor(a.lastFrame());
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, quadro, escrever };
}

test('ecrã: mostra a UC, o tipo, a oferta e o progresso do primeiro grupo', () => {
    const { a, quadro } = ecra();
    try {
        const q = quadro();
        assert.match(q, /Análise Matemática I/);
        assert.match(q, /1\/3/);
        for (const t of ['TP1', 'TP2', 'TP3']) assert.match(q, new RegExp(t));
        assert.match(q, /simulação ●/);
    } finally { a.unmount(); }
});

test('ecrã: a ordem das marcas é a ordem das opções e o resumo final não grava nada', async () => {
    const { a, quadro, escrever } = ecra();
    try {
        await escrever(BAIXO); await escrever(BAIXO); await escrever(' '); // TP3 primeiro
        await escrever('\u001B[A'); await escrever('\u001B[A'); await escrever(' '); // depois TP1
        await escrever('\r');
        assert.match(quadro(), /Estruturas Discretas/);
        assert.match(quadro(), /TP/);
        assert.match(quadro(), /2\/3/);
        await escrever(' '); await escrever('\r'); // TP1
        assert.match(quadro(), /3\/3/);
        await escrever(BAIXO); await escrever(' '); await escrever('\r'); // PL2
        const fim = quadro();
        assert.match(fim, /Análise Matemática I: TP3, TP1/);
        assert.match(fim, /Estruturas Discretas · TP: TP1/);
        assert.match(fim, /Estruturas Discretas · PL: PL2/);
        assert.match(fim, /Nada foi gravado/);
    } finally { a.unmount(); }
});

test('ecrã: «s» salta o grupo e o resumo diz que ficou por escolher', async () => {
    const { a, quadro, escrever } = ecra();
    try {
        await escrever('s'); await escrever('s'); await escrever('s');
        const fim = quadro();
        assert.match(fim, /Análise Matemática I: por escolher/);
        assert.match(fim, /Estruturas Discretas · PL: por escolher/);
    } finally { a.unmount(); }
});

test('ecrã: sem grupos, ou com erro, diz-o em claro', () => {
    const a = render(h(EcraTurmas, { colunas: 100, linhas: 30, modo: 'simulacao', versao: '2.0.113', proposta: { erro: 'Ainda não há config.proposto.json: corre npm run configurar.', grupos: [], jaPreenchidas: 0 } }));
    try { assert.match(semCor(a.lastFrame()), /npm run configurar/); } finally { a.unmount(); }
});

function app(extra = {}) {
    const a = render(h(AppEstado, { ler: () => dados, modo: 'simulacao', versao: '2.0.113', intervaloMs: 1000, lerTurmas: () => gruposDaProposta(PROPOSTA), ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, quadro, escrever };
}

test('app: «t» abre as turmas, Esc volta ao estado e a barra anuncia a tecla', async () => {
    const { a, quadro, escrever } = app();
    try {
        assert.match(quadro(), /t turmas/);
        await escrever('t');
        assert.match(quadro(), /Análise Matemática I/);
        assert.doesNotMatch(quadro(), /Confirmadas/);
        await escrever(ESC);
        assert.match(quadro(), /Estado/);
    } finally { a.unmount(); }
});

test('app: sem leitor de turmas, «t» não faz nada e a barra não a anuncia', async () => {
    const { a, quadro, escrever } = app({ lerTurmas: undefined });
    try {
        assert.doesNotMatch(quadro(), /t turmas/);
        await escrever('t');
        assert.match(quadro(), /Estado/);
    } finally { a.unmount(); }
});

test('entrada: liga o leitor de turmas ao ficheiro config.proposto.json', async () => {
    let props;
    const stdout = { isTTY: true, columns: 100, rows: 30, write() {} };
    const instancia = { unmount() {}, waitUntilExit: async () => {} };
    await executar({ estiloAntigo: true, argv: [], env: {}, stdin: { isTTY: true }, stdout, stderr: { write() {} }, sinais: { on() {}, removeListener() {} }, lerDados: () => dados, lerModo: () => null, lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), renderizar: () => instancia, criarElemento: p => { props = p; return null; } });
    assert.equal(typeof props.lerTurmas, 'function');
});
