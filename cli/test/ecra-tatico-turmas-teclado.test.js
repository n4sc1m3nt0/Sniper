import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R167 (D178, D179, T4b): o estado da escolha e o teclado do ecrã de turmas tático, e a tecla `t` no anfitrião.
// Só lê a proposta (regra 2): a gravação (`g`) é a T4c, por isso aqui nada se grava e nenhum teste toca em ficheiros.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppTatico, acaoDaTecla } = await import('../src/ecra-tatico.js');
const { reduzirTurmas, ESTADO_DAS_TURMAS } = await import('../src/ecra-tatico-turmas.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
const { executar } = await import('../src/entrada.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const BAIXO = '\u001B[B';
const CIMA = '\u001B[A';

const grupos = [
    { indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }
];
const proposta = { erro: null, grupos, jaPreenchidas: 0 };
const tecla = (entrada, chave = {}) => ({ tecla: entrada, chave });

// ---- o estado puro (reduzirTurmas) ----

test('reduzirTurmas: as setas movem o cursor e param nos extremos da oferta', () => {
    let e = ESTADO_DAS_TURMAS;
    e = reduzirTurmas(e, tecla('', { upArrow: true }), grupos);
    assert.equal(e.cursor, 0, 'não passa do princípio');
    for (let i = 0; i < 5; i++) e = reduzirTurmas(e, tecla('', { downArrow: true }), grupos);
    assert.equal(e.cursor, 2, 'não passa do fim (3 turmas)');
    e = reduzirTurmas(e, tecla('', { upArrow: true }), grupos);
    assert.equal(e.cursor, 1);
});

test('reduzirTurmas: o espaço marca pela ordem em que se carrega e desmarca à segunda', () => {
    let e = ESTADO_DAS_TURMAS;
    e = reduzirTurmas(e, tecla('', { downArrow: true }), grupos); // TP2
    e = reduzirTurmas(e, tecla(' '), grupos);
    e = reduzirTurmas(e, tecla('', { upArrow: true }), grupos); // TP1
    e = reduzirTurmas(e, tecla(' '), grupos);
    assert.deepEqual(e.marcadas, ['TP2', 'TP1'], 'a primeira marcada é a primeira da ordem');
    e = reduzirTurmas(e, tecla(' '), grupos); // desmarca TP1
    assert.deepEqual(e.marcadas, ['TP2']);
});

test('reduzirTurmas: o Enter sem nenhuma marca não faz nada; com marcas guarda a ordem e passa ao grupo seguinte', () => {
    const vazio = reduzirTurmas(ESTADO_DAS_TURMAS, tecla('', { return: true }), grupos);
    assert.deepEqual(vazio, ESTADO_DAS_TURMAS);
    let e = reduzirTurmas(ESTADO_DAS_TURMAS, tecla(' '), grupos);
    e = reduzirTurmas(e, tecla('', { return: true }), grupos);
    assert.equal(e.indice, 1);
    assert.deepEqual(e.escolhas, [['TP1']]);
    assert.equal(e.cursor, 0, 'o cursor volta ao princípio no grupo novo');
    assert.deepEqual(e.marcadas, [], 'as marcas não passam para o grupo novo');
});

test('reduzirTurmas: o `s` salta o grupo (fica por escolher, null) mesmo com marcas, e as marcas não ficam', () => {
    let e = reduzirTurmas(ESTADO_DAS_TURMAS, tecla(' '), grupos);
    e = reduzirTurmas(e, tecla('s'), grupos);
    assert.equal(e.indice, 1);
    assert.deepEqual(e.escolhas, [null]);
    assert.deepEqual(e.marcadas, []);
});

test('reduzirTurmas: no fim nenhuma tecla muda a escolha, e o estado anterior nunca é alterado', () => {
    const fim = { indice: 2, cursor: 0, marcadas: [], escolhas: [['TP2'], null] };
    for (const t of [tecla(' '), tecla('s'), tecla('', { return: true }), tecla('', { downArrow: true })]) assert.deepEqual(reduzirTurmas(fim, t, grupos), fim);
    const antes = JSON.stringify(ESTADO_DAS_TURMAS);
    reduzirTurmas(ESTADO_DAS_TURMAS, tecla(' '), grupos);
    assert.equal(JSON.stringify(ESTADO_DAS_TURMAS), antes, 'o estado inicial partilhado não muda');
});

test('reduzirTurmas: sem grupos (erro ou proposta vazia) nenhuma tecla faz nada', () => {
    for (const t of [tecla(' '), tecla('s'), tecla('', { return: true })]) assert.deepEqual(reduzirTurmas(ESTADO_DAS_TURMAS, t, []), ESTADO_DAS_TURMAS);
});

// ---- o encaminhamento da tecla `t` ----

test('acaoDaTecla: `t` abre as turmas só no estado, com leitor da proposta e fora da janela da hora H (D160)', () => {
    assert.equal(acaoDaTecla({ tecla: 't', chave: {}, ecra: null, comTurmas: true }), 'abrir-turmas');
    assert.equal(acaoDaTecla({ tecla: 't', chave: {}, ecra: null, comTurmas: false }), null, 'sem leitor (--demo) não faz nada');
    assert.equal(acaoDaTecla({ tecla: 't', chave: {}, ecra: null }), null, 'por omissão não faz nada');
    assert.equal(acaoDaTecla({ tecla: 't', chave: {}, ecra: null, comTurmas: true, janela: true }), null, 'perto da hora H a escolha de turmas não abre');
    for (const ecra of ['ajuda', 'detalhes']) assert.equal(acaoDaTecla({ tecla: 't', chave: {}, ecra, comTurmas: true }), 'abrir-turmas', `abre a partir de ${ecra} (D184, R179)`);
});

test('acaoDaTecla: com as turmas abertas nada é do anfitrião (R205: o `q` também é do ecrã, que pergunta antes de sair)', () => {
    const turmas = { ecra: 'turmas', comTurmas: true };
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ...turmas }), null);
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ...turmas }), null, 'o Esc volta lá dentro, não fecha a app');
    for (const t of ['?', 'd', ':', 't', 'c', 's', ' ']) assert.equal(acaoDaTecla({ tecla: t, chave: {}, ...turmas }), null, t);
    assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ...turmas }), null);
});

// ---- a app ----

function montar({ lerTurmas, ...extra } = {}) {
    const a = render(h(AppTatico, { lerTurmas, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, premir };
}

test('a app: `t` abre a escolha do primeiro grupo; Espaço, Enter e `s` percorrem os grupos até ao fim; Esc volta ao estado', async () => {
    const { a, quadro, premir } = montar({ lerTurmas: () => proposta });
    try {
        await premir('t');
        assert.match(quadro(), /TURMAS\s+1\/2/);
        assert.match(quadro(), /Análise Matemática · TP/);
        await premir(BAIXO); await premir(' '); await premir(CIMA); await premir(' ');
        assert.match(quadro(), /◉ 1 TP2/);
        assert.match(quadro(), /◉ 2 TP1/);
        await premir(ENTER);
        assert.match(quadro(), /TURMAS\s+2\/2/);
        assert.match(quadro(), /Física/);
        await premir('s');
        assert.match(quadro(), /ORDEM ESCOLHIDA/);
        assert.match(quadro(), /Análise Matemática · TP: TP2, TP1/);
        assert.match(quadro(), /Física: por escolher/);
        assert.match(quadro(), /Nada foi gravado/);
        await premir(ESC);
        assert.doesNotMatch(quadro(), /ORDEM ESCOLHIDA/);
        assert.match(quadro(), /ALVOS/, 'voltou ao estado, e a app não fechou');
    } finally { a.unmount(); }
});

test('a app: reabrir com `t` lê a proposta de novo e recomeça do primeiro grupo', async () => {
    let leituras = 0;
    const { a, quadro, premir } = montar({ lerTurmas: () => { leituras++; return proposta; } });
    try {
        await premir('t'); await premir(' '); await premir(ENTER);
        assert.match(quadro(), /TURMAS\s+2\/2/);
        await premir(ESC);
        await premir('t');
        assert.equal(leituras, 2);
        assert.match(quadro(), /TURMAS\s+1\/2/, 'não guarda a escolha da vez anterior');
        assert.doesNotMatch(quadro(), /◉/);
    } finally { a.unmount(); }
});

test('a app: sem proposta (erro) mostra o aviso e só o Esc volta; um leitor que rebenta nunca mostra a mensagem do erro', async () => {
    const erro = { erro: 'Ainda não há config.proposto.json: corre npm run configurar.', grupos: [], jaPreenchidas: 0 };
    const a1 = montar({ lerTurmas: () => erro });
    try {
        await a1.premir('t');
        assert.match(a1.quadro(), /Ainda não há config\.proposto\.json/);
        await a1.premir(' '); await a1.premir(ENTER); await a1.premir('s');
        assert.match(a1.quadro(), /Ainda não há config\.proposto\.json/, 'nenhuma tecla muda nada');
        await a1.premir(ESC);
        assert.match(a1.quadro(), /ALVOS/);
    } finally { a1.a.unmount(); }
    const a2 = montar({ lerTurmas: () => { throw new Error('SEGREDO-DO-CAMINHO /home/x/config.proposto.json'); } });
    try {
        await a2.premir('t');
        assert.match(a2.quadro(), /Não consegui ler a proposta/);
        assert.ok(a2.a.frames.every(f => !semCor(f).includes('SEGREDO-DO-CAMINHO')), 'a mensagem de um erro nunca aparece');
    } finally { a2.a.unmount(); }
});

test('a app: sem leitor da proposta a `t` não faz nada e não aparece nem no rodapé nem na ajuda; com leitor aparece nos dois', async () => {
    const sem = montar();
    try {
        await sem.premir('t');
        assert.match(sem.quadro(), /ALVOS/, 'continua no estado');
        assert.ok(!sem.quadro().split('\n').at(-1).includes('t turmas'));
        await sem.premir('?');
        assert.doesNotMatch(sem.quadro(), /t +turmas/);
    } finally { sem.a.unmount(); }
    const com = montar({ lerTurmas: () => proposta });
    try {
        assert.match(com.quadro().split('\n').at(-1), /t turmas/);
        await com.premir('?');
        assert.match(com.quadro(), /t +turmas/);
    } finally { com.a.unmount(); }
});

test('a app: perto da hora H (janela) a `t` não abre as turmas', async () => {
    const incerta = ESTADOS_TATICOS.find(e => e.janela);
    const { a, quadro, premir } = montar({ lerTurmas: () => proposta, ler: () => incerta });
    try {
        await esperar();
        await premir('t');
        assert.doesNotMatch(quadro(), /TURMAS\s+1\/2/);
        assert.ok(!quadro().split('\n').at(-1).includes('t turmas'), 'o rodapé também a esconde');
    } finally { a.unmount(); }
});

// ---- a entrada ----

function tty() {
    return Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
}
async function correrEntrada(argv, lerTurmas) {
    const props = [];
    await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas, lerAutomacao: () => ({ plano: { ok: false } }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElemento: () => null, criarElementoTatico: p => { props.push(p); return null; }
    });
    return props[0];
}

test('entrada --tatico: passa ao ecrã o leitor da proposta; o `--demo` nunca o passa', async () => {
    const lerTurmas = () => proposta;
    const p = await correrEntrada(['--tatico', '--cores', '24'], lerTurmas);
    assert.equal(p.lerTurmas, lerTurmas);
    const demo = await correrEntrada(['--tatico', '--demo', '--cores', '24'], lerTurmas);
    assert.equal(demo.lerTurmas, undefined);
});
