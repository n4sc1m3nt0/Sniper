import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R337 (A7, D315, D316; `docs/DESIGN-iA.md`, secção 10): Turmas, Configurações e Automação são o «controlo manual avançado»: abrem-se a partir do aviso do iA
// (`c`, `t`, `a`, só com o campo do «sim» vazio), o aviso di-lo, e o Esc volta ao iA. Nada deixa de funcionar: os ecrãs são os mesmos e os atalhos de antes ficam.
// Tudo com falsos: nada lê o `.env`, toca no site nem no config (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = q => semMoldura(q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const ENTER = '\r';
const ESC = '\u001B';
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const GRUPOS = { erro: null, grupos: [{ indice: 0, uc: 'Álgebra', tipo: 'TP', oferta: ['TP1', 'TP2'] }], jaPreenchidas: 0 };

function montar({ extra = {} } = {}) {
    const f = { lancamentos: 0, acoes: 0, gravacoes: 0 };
    const a = render(h(App, {
        semMovimento: true,
        lancarAutopiloto: () => { f.lancamentos++; return { cancelar() {}, pid: 1 }; },
        escreverCredenciais: () => { f.gravacoes++; return {}; }, relerCredenciais: () => COMPLETAS,
        lerTurmas: () => GRUPOS, gravarTurmas: () => { f.gravacoes++; },
        lerAutomacao: () => ({ plano: { ok: true, passos: [] }, estado: null, alvo: null }), executarAutomacao: () => { f.acoes++; return Promise.resolve({}); },
        ...extra
    }));
    return { a, f, q: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
}
const noAviso = async m => { await m.premir(ENTER); assert.match(m.q(), /iA · site real/); };

test('o aviso do iA diz que Configurações, Turmas e Automação são o controlo manual avançado, com as teclas', async () => {
    const m = montar();
    try {
        await noAviso(m);
        assert.doesNotMatch(m.q(), /controlo manual avançado/i, 'C5.5g-2b: o aviso abre em três linhas; o controlo manual está em «mais detalhes»');
        await m.premir('d');
        assert.match(m.q(), /controlo manual avançado/i);
        for (const nome of ['Configurações', 'Turmas', 'Automação']) assert.match(m.q(), new RegExp(nome));
    } finally { m.a.unmount(); }
});

for (const [tecla, titulo] of [['c', /Configurações/], ['t', /Turmas/], ['a', /Automação/]]) {
    test(`do aviso do iA, \`${tecla}\` abre o ecrã manual e o Esc volta ao iA, sem lançar nem gravar nada`, async () => {
        const m = montar();
        try {
            await noAviso(m);
            await m.premir(tecla);
            assert.match(m.q(), titulo);
            assert.doesNotMatch(m.q(), /iA · site real/);
            await m.premir(ESC);
            assert.match(m.q(), /iA · site real/);
            assert.equal(m.f.lancamentos, 0);
            assert.equal(m.f.gravacoes, 0);
            assert.equal(m.f.acoes, 0);
        } finally { m.a.unmount(); }
    });
}

test('das Configurações abertas a partir do iA, o Enter na linha Turmas abre-as e dois Esc voltam: às Configurações e ao iA', async () => {
    const m = montar();
    try {
        await noAviso(m);
        await m.premir('c');
        for (let i = 0; i < 3; i++) await m.premir('\u001B[B');
        await m.premir(ENTER);
        assert.match(m.q(), /Turmas/);
        await m.premir(ESC);
        assert.match(m.q(), /Configurações/);
        await m.premir(ESC);
        assert.match(m.q(), /iA · site real/);
    } finally { m.a.unmount(); }
});

test('com texto já escrito no campo do «sim», `c`, `t` e `a` são texto: não abrem nada', async () => {
    const m = montar();
    try {
        await noAviso(m);
        await m.premir('s');
        await m.premir('t');
        assert.match(m.q(), /iA · site real/);
        assert.match(m.q(), /st/);
        assert.equal(m.f.lancamentos, 0);
    } finally { m.a.unmount(); }
});

test('sem o fluxo de um ecrã manual, o aviso não o oferece e a tecla não faz nada', async () => {
    const m = montar({ extra: { lerTurmas: undefined, gravarTurmas: undefined, lerAutomacao: undefined, executarAutomacao: undefined } });
    try {
        await noAviso(m);
        assert.doesNotMatch(m.q(), /Turmas/);
        assert.doesNotMatch(m.q(), /Automação/);
        await m.premir('t'); await m.premir('a');
        assert.match(m.q(), /iA · site real/);
    } finally { m.a.unmount(); }
});

test('o Esc do iA, depois de uma ida ao controlo manual, leva ao Estado (não fica preso no iA)', async () => {
    const m = montar();
    try {
        await noAviso(m);
        await m.premir('t'); await m.premir(ESC);
        await m.premir(ESC);
        assert.doesNotMatch(m.q(), /› iA|iA · /);
        await m.premir('c'); await m.premir(ESC);
        assert.doesNotMatch(m.q(), /› iA|iA · /); // aberto a partir do Estado, o Esc volta ao Estado como antes
    } finally { m.a.unmount(); }
});
