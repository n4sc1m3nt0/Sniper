import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R206 (U5a, D192, F13 e F14 da auditoria): as turmas dizem onde se está e o que se pode fazer. A visão geral dos grupos vai no título
// (`✔` respondido, `–` saltado, `▸` o grupo aberto, `○` por responder: nunca só a cor); o rodapé diz ↑↓; e quando uma tecla não faz nada
// (Enter sem marcas, → num grupo por responder, ← no primeiro) o rodapé diz porquê, até à tecla seguinte.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraTurmas, FluxoTurmas } = await import('../src/ecra-escolher-turmas.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const ENTER = '\r';
const ESQUERDA = '\u001B[D';
const DIREITA = '\u001B[C';
const grupos = [
    { indice: 0, uc: 'Análise Matemática', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] },
    { indice: 2, uc: 'Programação', tipo: 'PL', oferta: ['PL1'] }
];
const proposta = { erro: null, grupos, jaPreenchidas: 0 };
const vista = (props, colunas = 100, linhas = 30) => semCor(render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', colunas, linhas, proposta, ...props })).lastFrame());
const rodapeDe = quadro => quadro.split('\n').at(-1);

function montar() {
    const a = render(h(FluxoTurmas, { modo: 'simulacao', hora: '14:32', proposta, gravar: () => ({ gravadas: 1, porEscolher: 0 }), aoTerminar() {}, aoSair() {}, colunas: 100, linhas: 30 }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, rodape: () => rodapeDe(quadro()), premir };
}

test('visão geral: o título mostra um sinal por grupo (respondido, saltado, aberto, por responder)', () => {
    assert.match(vista({ indice: 0 }), /Turmas\s+1\/3\s+▸ ○ ○/);
    assert.match(vista({ indice: 2, escolhas: [['TP1'], null] }), /Turmas\s+3\/3\s+✔ – ▸/);
    assert.match(vista({ indice: 1, escolhas: [['TP1']] }), /Turmas\s+2\/3\s+✔ ▸ ○/);
});

test('visão geral: um grupo já respondido, aberto outra vez com ←, continua a mostrar-se como aberto', () => {
    assert.match(vista({ indice: 0, escolhas: [['TP1'], null] }), /Turmas\s+1\/3\s+▸ – ○/);
});

test('visão geral: com um só grupo não há nada para ver (sem sinais) e o fim não a repete', () => {
    const um = { erro: null, grupos: [grupos[0]], jaPreenchidas: 0 };
    assert.doesNotMatch(vista({ proposta: um }), /▸/);
    assert.doesNotMatch(vista({ indice: 3, escolhas: [['TP1'], null, null] }), /▸/);
});

test('rodapé: diz ↑↓ enquanto se escolhe, e não no fim nem sem grupos; a 80×24 cabe tudo, a saída incluída', () => {
    assert.match(rodapeDe(vista({ indice: 0 })), /↑↓ move/);
    const largo = rodapeDe(vista({ indice: 1, escolhas: [['TP1']] }, 80, 24));
    for (const parte of [/↑↓ move/, /Espaço marca/, /Enter/, /s salta/, /←→ grupos/, /Esc volta/, /Ctrl\+C sair/]) assert.match(largo, parte, largo);
    assert.doesNotMatch(rodapeDe(vista({ indice: 3, escolhas: [['TP1'], null, null] })), /↑↓/);
    assert.doesNotMatch(rodapeDe(vista({ proposta: { erro: 'sem proposta', grupos: [], jaPreenchidas: 0 } })), /↑↓/);
});

test('rodapé: com uma só turma a oferecer não há para onde mover o cursor, por isso não promete ↑↓', () => {
    assert.doesNotMatch(rodapeDe(vista({ indice: 2 })), /↑↓/);
});

test('Enter sem nenhuma turma marcada diz o que fazer, e a tecla seguinte limpa a mensagem', async () => {
    const m = montar();
    try {
        await m.premir(ENTER);
        assert.match(m.rodape(), /Marca uma turma com Espaço/);
        assert.match(m.quadro(), /Turmas\s+1\/3/, 'não saiu do grupo');
        await m.premir('x');
        assert.doesNotMatch(m.rodape(), /Marca uma turma/);
        assert.match(m.rodape(), /Espaço marca/, 'o rodapé voltou');
    } finally { m.a.unmount(); }
});

test('→ num grupo por responder diz porquê; ← no primeiro grupo diz que é o primeiro', async () => {
    const m = montar();
    try {
        await m.premir(DIREITA);
        assert.match(m.rodape(), /Responde primeiro a este grupo/);
        assert.match(m.quadro(), /Turmas\s+1\/3/);
        await m.premir(ESQUERDA);
        assert.match(m.rodape(), /primeiro grupo/);
        assert.doesNotMatch(m.rodape(), /Responde primeiro/, 'só a mensagem da última tecla');
    } finally { m.a.unmount(); }
});

test('uma tecla que faz alguma coisa não deixa mensagem: marcar, confirmar e ← para um grupo anterior', async () => {
    const m = montar();
    try {
        await m.premir(ENTER); // mensagem
        await m.premir(' ');
        assert.doesNotMatch(m.rodape(), /Marca uma turma/);
        await m.premir(ENTER); // confirma, passa ao grupo 2
        assert.match(m.quadro(), /Turmas\s+2\/3\s+✔ ▸ ○/, 'a visão geral acompanha');
        await m.premir(ESQUERDA);
        assert.match(m.quadro(), /Turmas\s+1\/3/);
        assert.doesNotMatch(m.rodape(), /primeiro grupo/, 'a ← que andou não se queixa');
    } finally { m.a.unmount(); }
});
