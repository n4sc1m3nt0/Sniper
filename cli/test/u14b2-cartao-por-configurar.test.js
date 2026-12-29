import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R328 (U14b-2, D307): o Estado ganha o cartão «Por configurar» com o que falta (Conta, Turmas), só na sessão do primeiro arranque
// (a que tem boas-vindas) e só enquanto falta algo. Nada é obrigatório: o cartão diz onde se resolve. Lê-se de novo a cada regresso ao Estado.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, EcraEstado } = await import('../src/app.js');
const { porConfigurar } = await import('../src/onboarding.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const SEM = { existe: false, utilizador: false, palavraPasse: false };
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const ENTER = '\r';
const ESC = '\u001B';

test('porConfigurar: Conta sem credenciais completas, Turmas com grupos por escolher; nada quando está tudo', () => {
    assert.deepEqual(porConfigurar({ credenciais: SEM, turmasPorEscolher: 0 }).map(x => x.nome), ['Conta']);
    assert.deepEqual(porConfigurar({ credenciais: { existe: true, utilizador: true, palavraPasse: false }, turmasPorEscolher: 0 }).map(x => x.nome), ['Conta']);
    assert.deepEqual(porConfigurar({ credenciais: COMPLETAS, turmasPorEscolher: 2 }).map(x => x.nome), ['Turmas']);
    assert.deepEqual(porConfigurar({ credenciais: SEM, turmasPorEscolher: 3 }).map(x => x.nome), ['Conta', 'Turmas']);
    assert.deepEqual(porConfigurar({ credenciais: COMPLETAS, turmasPorEscolher: 0 }), []);
    for (const x of porConfigurar({ credenciais: SEM, turmasPorEscolher: 3 })) assert.ok(x.detalhe.includes('c'), 'diz onde se resolve');
});

const cartao = [{ nome: 'Conta', detalhe: 'carrega em c' }, { nome: 'Turmas', detalhe: 'c › Turmas' }];
const quadro = (estado, colunas, linhas) => semCor(render(h(EcraEstado, { estado, vivas: new Set(['?', 'd', '/', 'Ctrl+C']), colunas, linhas })).lastFrame());

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    test(`o Estado com \`porConfigurar\` mostra o cartão a ${colunas}×${linhas} e o ecrã continua com ${linhas} linhas`, () => {
        const q = quadro({ ...ESTADOS_DEMO[0], porConfigurar: cartao }, colunas, linhas);
        assert.match(q, /Por configurar/);
        assert.match(q, /Conta/);
        assert.match(q, /Turmas/);
        assert.equal(q.split('\n').length, linhas);
    });
    test(`sem \`porConfigurar\` (ou vazio) não há cartão a ${colunas}×${linhas}`, () => {
        assert.doesNotMatch(quadro(ESTADOS_DEMO[0], colunas, linhas), /Por configurar/);
        assert.doesNotMatch(quadro({ ...ESTADOS_DEMO[0], porConfigurar: [] }, colunas, linhas), /Por configurar/);
    });
}

function montar({ credenciais = SEM, relida = credenciais, boasVindas = { turmasPorEscolher: 0 }, proposta = () => ({ erro: null, grupos: [], jaPreenchidas: 1 }) } = {}) {
    const a = render(h(App, {
        arranque: credenciais, boasVindas, semMovimento: true, escreverCredenciais: () => ({}), relerCredenciais: () => relida,
        lerTurmas: () => proposta(), lancarEnsaio: () => ({ cancelar() {}, pid: 1 })
    }));
    const q = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, q, premir };
}
const aoEstado = async m => { for (let i = 0; i < 5; i++) await m.premir(ENTER); assert.match(m.q(), /Alvos/); };

test('a demonstração do primeiro arranque mostra o cartão com a Conta por fazer', async () => {
    const m = montar();
    try { await aoEstado(m); assert.match(m.q(), /Por configurar/); assert.match(m.q(), /Conta/); } finally { m.a.unmount(); }
});

test('com a conta feita, o regresso ao Estado relê e o cartão perde a Conta; sobra a Turma por escolher até ela ficar feita', async () => {
    let grupos = [{ uc: 'Física', tipo: 'T', oferta: ['T1', 'T2'] }];
    const m = montar({ credenciais: SEM, relida: COMPLETAS, boasVindas: { turmasPorEscolher: 1 }, proposta: () => ({ erro: null, grupos, jaPreenchidas: 0 }) });
    try {
        await aoEstado(m);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        await m.premir('c'); await m.premir(ESC);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/);
        assert.match(m.q(), /Por configurar/);
        assert.doesNotMatch(m.q().split('Por configurar')[1].slice(0, 200), /Conta/);
        assert.match(m.q(), /Turmas/);
        grupos = [];
        await m.premir('c'); await m.premir(ESC);
        assert.doesNotMatch(m.q(), /Por configurar/, 'tudo feito: o cartão desaparece');
    } finally { m.a.unmount(); }
});

test('numa sessão sem boas-vindas (arranque normal) nunca há cartão, mesmo com algo por fazer', async () => {
    const a = render(h(App, { arranque: null, boasVindas: null, semMovimento: true }));
    try { await esperar(); assert.doesNotMatch(semCor(a.lastFrame()), /Por configurar/); } finally { a.unmount(); }
});
