import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// C5.5b (AC-U4, R377): uma turma marcada com o espaço mas ainda sem o Enter (sem entrar em `escolhas`) também é «por gravar»:
// o Esc e o `q` perguntam antes de a deitar fora. Marcas iguais às já confirmadas desse grupo não contam. Gravadores de mentira.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoTurmas } = await import('../src/ecra-escolher-turmas.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const ESQUERDA = '\u001B[D';
const grupos = [
    { indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }
];

function montar() {
    const chamadas = { sair: 0, terminar: 0 };
    const a = render(h(FluxoTurmas, {
        modo: 'simulacao', hora: '14:32', proposta: { erro: null, grupos, jaPreenchidas: 0 }, gravar: () => ({ gravadas: 1, porEscolher: 1 }),
        janela: false, colunas: 100, linhas: 30, aoTerminar: () => { chamadas.terminar++; }, aoSair: () => { chamadas.sair++; }
    }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, chamadas, quadro, premir };
}

test('com TP1 marcada (espaço) e sem Enter, o Esc pergunta em vez de sair', async () => {
    const m = montar();
    try {
        await m.premir(' ');
        await m.premir(ESC);
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 0 });
        assert.match(m.quadro(), /Respostas por gravar/);
        await m.premir(ENTER);
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 1 });
    } finally { m.a.unmount(); }
});

test('com uma marca por confirmar, o `q` também pergunta, e outra tecla fica', async () => {
    const m = montar();
    try {
        await m.premir(' ');
        await m.premir('q');
        assert.match(m.quadro(), /Respostas por gravar/);
        await m.premir('n');
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 0 });
        assert.doesNotMatch(m.quadro(), /Respostas por gravar/);
    } finally { m.a.unmount(); }
});

test('sem marcas, o Esc sai logo; desmarcar a marca também deixa sair logo', async () => {
    const m = montar();
    try {
        await m.premir(' ');
        await m.premir(' '); // desmarca
        await m.premir(ESC);
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 1 });
    } finally { m.a.unmount(); }
});

test('voltar a um grupo já confirmado, sem mexer, não conta como marca por confirmar (mas a resposta já confirmada continua por gravar)', async () => {
    const m = montar();
    try {
        await m.premir(' ');
        await m.premir(ENTER); // confirma TP1 e passa a Física
        await m.premir(ESQUERDA); // volta ao grupo já confirmado, com a marca igual
        await m.premir(ESC);
        assert.match(m.quadro(), /Respostas por gravar/); // por causa da escolha confirmada (regra de sempre)
        assert.deepEqual(m.chamadas, { sair: 0, terminar: 0 });
    } finally { m.a.unmount(); }
});

test('mudar as marcas de um grupo já confirmado e sair sem Enter pergunta', async () => {
    const m = montar();
    try {
        await m.premir(' ');
        await m.premir(ENTER);
        await m.premir(ESQUERDA);
        await m.premir('\u001B[B');
        await m.premir(' '); // marca também TP2: já difere da escolha confirmada
        await m.premir(ESC);
        assert.match(m.quadro(), /Respostas por gravar/);
    } finally { m.a.unmount(); }
});

test('o fim das Turmas já não manda copiar a ordem à mão: diz que o iA a aplica com o «sim» (D316, D377)', async () => {
    const m = montar();
    try {
        await m.premir(' ');
        await m.premir(ENTER);
        await m.premir('s');
        assert.match(m.quadro(), /o iA aplica a/);
        assert.doesNotMatch(m.quadro(), /copia a ordem|à mão/);
        await m.premir('g');
        assert.match(m.quadro(), /o iA aplica a ordem com o «sim»/);
        assert.doesNotMatch(m.quadro(), /copia a ordem|à mão/);
    } finally { m.a.unmount(); }
});
