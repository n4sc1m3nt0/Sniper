import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R336 (A3, D315, D316, D313; `docs/DESIGN-iA.md`, secção 10): o Enter final do primeiro arranque leva ao iA, que começa pelo que falta (A2); o Esc leva ao
// Estado em demonstração (D307). Sem o iA, ou na hora H, o fim do onboarding é o de antes. A página «Como funciona» ganha a frase simples, sem jargão.
// Tudo com falsos: nada lê o `.env`, toca no site nem no config (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { PAGINAS_DE_BOAS_VINDAS } = await import('../src/ecra-arranque.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const SEM = { existe: false, utilizador: false, palavraPasse: false };
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };

function montar({ credenciais = SEM, extra = {} } = {}) {
    const f = { lancamentos: 0, escritas: [], conta: credenciais };
    const a = render(h(App, {
        arranque: credenciais, boasVindas: { turmasPorEscolher: 0 }, semMovimento: true,
        lancarAutopiloto: () => { f.lancamentos++; return { cancelar() {}, pid: 1 }; },
        escreverCredenciais: p => { f.escritas.push(p); f.conta = COMPLETAS; return {}; }, relerCredenciais: () => f.conta,
        lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 1 }), lancarEnsaio: () => ({ cancelar() {}, pid: 1 }),
        ...extra
    }));
    return { a, f, q: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
}
const noArranque = async m => { for (let i = 0; i < 4; i++) await m.premir(ENTER); assert.match(m.q(), /Credenciais/); };

test('sem conta, o Enter final do arranque abre as credenciais do iA (não o Estado), e o Esc leva ao Estado em demonstração', async () => {
    const m = montar();
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.q(), /Estado › Credenciais|Utilizador:/);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/);
        await m.premir(ESC);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        assert.match(m.q(), /Alvos/);
        assert.equal(m.f.escritas.length, 0);
        assert.equal(m.f.lancamentos, 0);
    } finally { m.a.unmount(); }
});

test('sem conta: escrever a conta leva ao aviso do iA, sem lançar nada; o Esc do aviso leva ao Estado real (já há conta)', async () => {
    const m = montar();
    try {
        await noArranque(m);
        await m.premir(ENTER);
        await m.premir('ana'); await m.premir(ENTER);
        await m.premir('segredo-A3'); await m.premir(ENTER);
        assert.doesNotMatch(m.q(), /segredo-A3/);
        await m.premir(ENTER);
        assert.match(m.q(), /Autopiloto · site real/);
        assert.equal(m.f.lancamentos, 0);
        await m.premir(ESC);
        assert.doesNotMatch(m.q(), /Autopiloto/);
        assert.doesNotMatch(m.q(), /DEMONSTRAÇÃO/);
    } finally { m.a.unmount(); }
});

test('com a conta completa, o Enter final do arranque abre o aviso do iA e o Esc leva ao Estado', async () => {
    const m = montar({ credenciais: COMPLETAS });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.q(), /Autopiloto · site real/);
        assert.equal(m.f.lancamentos, 0);
        await m.premir(ESC);
        assert.match(m.q(), /Alvos/);
        assert.doesNotMatch(m.q(), /Autopiloto/);
    } finally { m.a.unmount(); }
});

test('sem o iA, o fim do onboarding é o de antes: sem conta vai ao Estado em demonstração', async () => {
    const m = montar({ extra: { lancarAutopiloto: undefined } });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.match(m.q(), /DEMONSTRAÇÃO/);
        assert.doesNotMatch(m.q(), /Autopiloto/);
    } finally { m.a.unmount(); }
});

test('perto da hora H o iA não abre (D160): o fim do onboarding é o de antes', async () => {
    const m = montar({ extra: { ler: () => ({ janela: true, alvos: [], modo: 'simulacao', hora: '--:--:--' }) } });
    try {
        await noArranque(m);
        await m.premir(ENTER);
        assert.doesNotMatch(m.q(), /Autopiloto/);
    } finally { m.a.unmount(); }
});

test('a página «Como funciona» diz, em linguagem simples, que o sniper ajuda a preparar tudo, passo a passo, sem jargão', () => {
    const pagina = PAGINAS_DE_BOAS_VINDAS.find(p => p.nome === 'Como funciona');
    const texto = pagina.paragrafos.join('\n');
    assert.match(texto, /O sniper ajuda-te a preparar tudo, passo a passo\./);
    assert.doesNotMatch(texto, /\bD\d{2,3}\b|regras|modelo de linguagem|planeador/i);
});
