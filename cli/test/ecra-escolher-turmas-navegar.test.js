import { test } from 'node:test';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R180 (D184, N4): nas turmas, ← e → passam de um grupo a outro (incluindo voltar a um já respondido) e o Esc sai a meio sem gravar nada.
// A escolha é sempre uma lista sem buracos: um grupo só se passa com Enter (escolhe) ou `s` (salta); as marcas por confirmar perdem-se ao sair do grupo.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { reduzirTurmas, ESTADO_DAS_TURMAS, EcraTurmas } = await import('../src/ecra-escolher-turmas.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const ENTER = '\r';
const ESC = '\u001B';
const BAIXO = '\u001B[B';
const ESQUERDA = '\u001B[D';
const DIREITA = '\u001B[C';

const grupos = [
    { indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] },
    { indice: 2, uc: 'Química', tipo: 'PL', oferta: ['PL1', 'PL2'] }
];
const proposta = { erro: null, grupos, jaPreenchidas: 0 };
const tecla = (entrada, chave = {}) => ({ tecla: entrada, chave });
const ESQ = tecla('', { leftArrow: true });
const DIR = tecla('', { rightArrow: true });
const ENT = tecla('', { return: true });
const passos = (estado, ...teclas) => teclas.reduce((e, t) => reduzirTurmas(e, t, grupos), estado);

// ---- o estado puro ----

test('reduzirTurmas: no primeiro grupo a ← não faz nada, e a → também não enquanto o grupo não tem resposta', () => {
    assert.deepEqual(reduzirTurmas(ESTADO_DAS_TURMAS, ESQ, grupos), ESTADO_DAS_TURMAS);
    assert.deepEqual(reduzirTurmas(ESTADO_DAS_TURMAS, DIR, grupos), ESTADO_DAS_TURMAS);
    const comMarca = passos(ESTADO_DAS_TURMAS, tecla(' '));
    assert.deepEqual(reduzirTurmas(comMarca, DIR, grupos), comMarca, 'marcar sem confirmar não deixa avançar com →');
});

test('reduzirTurmas: a ← volta ao grupo já respondido com a ordem que lá ficou, e guarda as respostas todas', () => {
    let e = passos(ESTADO_DAS_TURMAS, tecla('', { downArrow: true }), tecla(' '), tecla('', { upArrow: true }), tecla(' '), ENT); // grupo 0: TP2, TP1
    assert.equal(e.indice, 1);
    e = reduzirTurmas(e, ESQ, grupos);
    assert.equal(e.indice, 0);
    assert.deepEqual(e.marcadas, ['TP2', 'TP1']);
    assert.equal(e.cursor, 0);
    assert.deepEqual(e.escolhas, [['TP2', 'TP1']]);
});

test('reduzirTurmas: refazer um grupo troca a resposta e passa ao seguinte sem apagar as outras', () => {
    let e = passos(ESTADO_DAS_TURMAS, tecla(' '), ENT, tecla('', { downArrow: true }), tecla(' '), ENT, tecla('s')); // 0: TP1, 1: T2, 2: saltado, no fim
    assert.equal(e.indice, 3);
    e = passos(e, ESQ, ESQ, ESQ); // até ao grupo 0
    assert.equal(e.indice, 0);
    e = passos(e, tecla(' '), tecla('', { downArrow: true }), tecla(' '), ENT); // tira TP1, marca TP2
    assert.equal(e.indice, 1, 'passa ao grupo seguinte, não ao fim');
    assert.deepEqual(e.escolhas, [['TP2'], ['T2'], null]);
    assert.deepEqual(e.marcadas, ['T2'], 'o grupo seguinte mostra a resposta que já tinha');
});

test('reduzirTurmas: a → só passa por grupos já respondidos e leva ao fim se todos o estão', () => {
    let e = passos(ESTADO_DAS_TURMAS, tecla(' '), ENT, tecla('s'), tecla(' '), ENT); // 0, 1 (saltado), 2: três respostas
    assert.equal(e.indice, 3);
    e = passos(e, ESQ, ESQ, ESQ);
    assert.equal(e.indice, 0);
    e = reduzirTurmas(e, DIR, grupos);
    assert.equal(e.indice, 1);
    assert.deepEqual(e.marcadas, [], 'o grupo saltado não traz marcas');
    e = passos(e, DIR, DIR);
    assert.equal(e.indice, 3, 'a → passou pelos três respondidos e chegou ao fim');
    assert.deepEqual(reduzirTurmas(e, DIR, grupos), e, 'no fim a → não faz nada');
    assert.deepEqual(e.escolhas, [['TP1'], null, ['PL1']], 'andar com as setas nunca muda uma resposta');
});

test('reduzirTurmas: do fim a ← volta ao último grupo com a sua resposta; num grupo por responder a → não faz nada', () => {
    let e = passos(ESTADO_DAS_TURMAS, tecla(' '), ENT, tecla('s'), tecla(' '), ENT);
    e = reduzirTurmas(e, ESQ, grupos);
    assert.equal(e.indice, 2);
    assert.deepEqual(e.marcadas, ['PL1']);
    const meio = passos(ESTADO_DAS_TURMAS, tecla(' '), ENT); // grupo 1 por responder
    assert.deepEqual(reduzirTurmas(meio, DIR, grupos), meio);
});

test('reduzirTurmas: as marcas por confirmar perdem-se ao sair com ←, e o `s` num grupo já respondido troca a resposta por «saltado»', () => {
    let e = passos(ESTADO_DAS_TURMAS, tecla(' '), ENT, tecla(' ')); // grupo 1 com T1 marcada, por confirmar
    e = passos(e, ESQ, DIR);
    assert.equal(e.indice, 1);
    assert.deepEqual(e.marcadas, [], 'a T1 nunca foi confirmada');
    e = passos(e, ESQ, tecla('s'));
    assert.deepEqual(e.escolhas, [null], 'saltar um grupo já respondido deixa-o por escolher');
    assert.equal(e.indice, 1);
});

test('reduzirTurmas: com teclas quaisquer a escolha nunca fica com buracos, e o estado anterior nunca é alterado', () => {
    const todas = [ESQ, DIR, ENT, tecla(' '), tecla('s'), tecla('', { downArrow: true }), tecla('', { upArrow: true })];
    let semente = 12345;
    const sorte = n => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente % n; };
    for (let corrida = 0; corrida < 200; corrida++) {
        let e = ESTADO_DAS_TURMAS;
        for (let i = 0; i < 40; i++) {
            const antes = JSON.stringify(e);
            const novo = reduzirTurmas(e, todas[sorte(todas.length)], grupos);
            assert.equal(JSON.stringify(e), antes, 'não altera o estado recebido');
            assert.ok(Object.isFrozen(ESTADO_DAS_TURMAS.escolhas), 'o estado inicial continua congelado');
            assert.ok(novo.indice >= 0 && novo.indice <= grupos.length);
            assert.ok(novo.escolhas.length >= novo.indice, 'há resposta para todos os grupos antes do atual');
            for (let k = 0; k < novo.escolhas.length; k++) {
                assert.ok(k in novo.escolhas && (novo.escolhas[k] === null || (Array.isArray(novo.escolhas[k]) && novo.escolhas[k].length > 0)), 'resposta válida, sem buracos');
            }
            e = novo;
        }
    }
});

// ---- a vista ----

test('vista: o rodapé só oferece ←→ quando fazem alguma coisa, e a 80×24 continua a dizer q sair', () => {
    const rodape = props => semCor(render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', colunas: 80, linhas: 24, proposta, ...props })).lastFrame()).split('\n').at(-1);
    assert.doesNotMatch(rodape({ indice: 0 }), /←→/, 'no primeiro grupo por responder não há para onde ir');
    const meio = rodape({ indice: 1, escolhas: [['TP1']] });
    assert.match(meio, /←→ grupos/);
    assert.match(meio, /Ctrl\+C sair/, 'cabe a 80 colunas sem cortar a saída');
    assert.match(rodape({ indice: 0, escolhas: [['TP1']] }), /←→ grupos/, 'num grupo já respondido a → leva ao seguinte');
    const fim = rodape({ indice: 3, escolhas: [['TP1'], null, ['PL1']], podeGravar: true });
    assert.match(fim, /← rever/);
    assert.match(fim, /g grava/);
    assert.match(fim, /Ctrl\+C sair/);
});

test('vista: um grupo saltado diz que foi saltado', () => {
    const v = semCor(render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 30, proposta, indice: 1, escolhas: [['TP1'], null] })).lastFrame());
    assert.match(v, /Física · saltado/);
});

// ---- a app ----

function montar({ gravarTurmas } = {}) {
    const a = render(h(App, { ...PROPS_DAS_CONFIGURACOES, lerTurmas: () => proposta, gravarTurmas }));
    const quadro = () => semCor(a.lastFrame());
    const rodape = () => quadro().split('\n').at(-1);
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, rodape, premir };
}

test('app: voltar com ← a um grupo respondido mostra a resposta, e refazê-la troca-a no fim', async () => {
    const m = montar({ gravarTurmas: () => ({ gravadas: 3, porEscolher: 0 }) });
    try {
        await abrirTurmas(m.premir);
        await m.premir(' '); await m.premir(ENTER); // grupo 1: TP1
        assert.match(m.quadro(), /Turmas\s+2\/3/);
        await m.premir(ESQUERDA);
        assert.match(m.quadro(), /Turmas\s+1\/3/);
        assert.match(m.quadro(), /◉ 1 TP1/);
        await m.premir(' '); await m.premir(BAIXO); await m.premir(' '); await m.premir(ENTER); // tira TP1, marca TP2
        assert.match(m.quadro(), /Turmas\s+2\/3/);
        await m.premir('s'); await m.premir('s');
        assert.match(m.quadro(), /Análise Matemática · TP: TP2\b/);
        assert.doesNotMatch(m.quadro(), /TP: TP1/);
    } finally { m.a.unmount(); }
});

test('app: a → passa ao grupo já respondido; num por responder não passa; o Esc a meio volta ao estado sem gravar nada', async () => {
    let gravacoes = 0;
    const m = montar({ gravarTurmas: () => { gravacoes++; return { gravadas: 1, porEscolher: 0 }; } });
    try {
        await abrirTurmas(m.premir);
        await m.premir(DIREITA);
        assert.match(m.quadro(), /Turmas\s+1\/3/, 'o grupo 1 ainda não tem resposta');
        await m.premir(' '); await m.premir(ENTER);
        await m.premir(ESQUERDA); await m.premir(DIREITA);
        assert.match(m.quadro(), /Turmas\s+2\/3/);
        await m.premir(ESC);
        assert.match(m.quadro(), /por gravar/, 'R205 (U4b): com resposta por gravar o Esc pergunta');
        await m.premir(ENTER); // D303 (R307): Enter sai (para as Configurações, R325)
        await m.premir(ESC);
        assert.match(m.quadro(), /Alvos/, 'voltou ao estado');
        assert.equal(gravacoes, 0, 'sair a meio não grava');
        await m.premir('g');
        assert.equal(gravacoes, 0);
        await abrirTurmas(m.premir);
        assert.match(m.quadro(), /Turmas\s+1\/3/, 'reabrir recomeça sem as escolhas da vez anterior');
        assert.doesNotMatch(m.quadro(), /◉/);
    } finally { m.a.unmount(); }
});

test('app: do fim a ← volta ao último grupo e o `g` deixa de existir até chegar outra vez ao fim; mudar uma escolha permite gravar de novo', async () => {
    const chamadas = [];
    const m = montar({ gravarTurmas: (g, e) => { chamadas.push(e); return { gravadas: 1, porEscolher: 0 }; } });
    try {
        await abrirTurmas(m.premir);
        await m.premir(' '); await m.premir(ENTER); await m.premir('s'); await m.premir('s'); // fim: [TP1], null, null
        assert.match(m.rodape(), /g grava/);
        await m.premir(ESQUERDA);
        assert.match(m.quadro(), /Turmas\s+3\/3/);
        assert.doesNotMatch(m.rodape(), /g grava/);
        await m.premir('g');
        assert.equal(chamadas.length, 0, 'fora do fim o `g` não grava');
        await m.premir(DIREITA);
        assert.match(m.quadro(), /Ordem escolhida/);
        await m.premir('g');
        assert.equal(chamadas.length, 1);
        assert.deepEqual(chamadas[0], [['TP1'], null, null]);
        await m.premir(ESQUERDA); await m.premir(DIREITA); await m.premir('g');
        assert.equal(chamadas.length, 1, 'andar sem mudar nada não deixa gravar duas vezes o mesmo');
        await m.premir(ESQUERDA); await m.premir(' '); await m.premir(ENTER); // grupo 3 passa de saltado a PL1
        assert.match(m.quadro(), /Ordem escolhida/);
        assert.match(m.rodape(), /g grava/, 'a escolha mudou: já se pode gravar');
        await m.premir('g');
        assert.deepEqual(chamadas.at(-1), [['TP1'], null, ['PL1']]);
        assert.equal(chamadas.length, 2);
    } finally { m.a.unmount(); }
});
