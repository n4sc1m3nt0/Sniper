import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppEstado } = await import('../src/app-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const ESC = '\u001B';

const FALTAM = { existe: false, utilizador: false, palavraPasse: false };
const PREENCHIDAS = { existe: true, utilizador: true, palavraPasse: true };
const dados = { erro: null, resumo: { total: 0, confirmadas: 0, itens: [], incertas: [] }, registo: [] };
const PROPOSTA = { erro: null, jaPreenchidas: 0, grupos: [
    { indice: 0, uc: 'Análise Matemática I', tipo: null, oferta: ['TP1', 'TP2'] },
    { indice: 1, uc: 'Estruturas Discretas', tipo: 'TP', oferta: ['TP1', 'TP2'] }
] };

const base = (extra = {}) => ({
    ler: () => dados, modo: 'simulacao', versao: '2.0.127', intervaloMs: 1000,
    arranque: PREENCHIDAS, boasVindas: { turmasPorEscolher: 2 },
    lerTurmas: () => PROPOSTA, gravarTurmas: () => ({ ok: true }), lancarEnsaio: () => ({ cancelar() {} }), ...extra
});
const tecla = async (f, t) => { f.stdin.write(t); await espera(70); };
const quadro = f => semCor(f.lastFrame());

test('D130: das boas-vindas, Enter leva às credenciais, depois às turmas, ao ensaio e por fim ao estado', async () => {
    const f = render(h(AppEstado, base()));
    try {
        assert.match(quadro(f), /Passo 1 de 4|Passo 2 de 4/);
        await tecla(f, '\r'); assert.match(quadro(f), /Credenciais/);
        await tecla(f, '\r'); assert.match(quadro(f), /Turmas · 1\/2/, 'com turmas por escolher, abre a escolha');
        await tecla(f, ESC); assert.match(quadro(f), /Ensaio/, 'Esc nas turmas segue para o ensaio');
        assert.doesNotMatch(quadro(f), /Por UC/);
        await tecla(f, ESC); assert.match(quadro(f), /Por UC/, 'Esc no ensaio acaba o onboarding');
    } finally { f.unmount(); }
});

test('D130: sem turmas por escolher, o passo das turmas não abre; vai direto ao ensaio', async () => {
    const f = render(h(AppEstado, base({ arranque: FALTAM, boasVindas: { turmasPorEscolher: 0 } })));
    try {
        await tecla(f, '\r'); assert.match(quadro(f), /Credenciais/);
        await tecla(f, '\r');
        assert.doesNotMatch(quadro(f), /Turmas/);
        assert.match(quadro(f), /Ensaio/);
    } finally { f.unmount(); }
});

test('D130: «s» nas boas-vindas salta tudo, também as turmas e o ensaio', async () => {
    const f = render(h(AppEstado, base()));
    try {
        await tecla(f, 's');
        assert.match(quadro(f), /Por UC/);
        assert.doesNotMatch(quadro(f), /Turmas ·|Ensaio/);
        await tecla(f, 't'); assert.match(quadro(f), /Turmas · 1\/2/);
        await tecla(f, ESC);
        assert.match(quadro(f), /Por UC/, 'depois de saltar, Esc nas turmas não abre o ensaio');
        assert.doesNotMatch(quadro(f), /Ensaio/);
    } finally { f.unmount(); }
});

test('D130: sem o pedido de onboarding (--arranque sozinho), Enter no arranque vai ao estado e não às turmas', async () => {
    const f = render(h(AppEstado, base({ boasVindas: null })));
    try {
        await tecla(f, '\r');
        assert.match(quadro(f), /Por UC/);
    } finally { f.unmount(); }
});

test('D130: depois do onboarding, «t» e Esc voltam ao estado, não ao ensaio (a sequência acaba)', async () => {
    const f = render(h(AppEstado, base()));
    try {
        for (const t of ['\r', '\r', ESC, ESC]) await tecla(f, t);
        assert.match(quadro(f), /Por UC/);
        await tecla(f, 't'); assert.match(quadro(f), /Turmas · 1\/2/);
        await tecla(f, ESC);
        assert.match(quadro(f), /Por UC/);
        assert.doesNotMatch(quadro(f), /Ensaio/);
    } finally { f.unmount(); }
});

test('D130: sem ensaio disponível, o fim das turmas acaba o onboarding', async () => {
    const f = render(h(AppEstado, base({ lancarEnsaio: undefined })));
    try {
        for (const t of ['\r', '\r', ESC]) await tecla(f, t);
        assert.match(quadro(f), /Por UC/);
    } finally { f.unmount(); }
});

// ---------- R156: a automação entra na sequência guiada, depois do ensaio ----------

const DADOS_AUTOMACAO = (ok = true) => ({ plano: { ok, passos: ok ? [{ id: 'logs', texto: 'Criar a pasta dos registos do launchd' }] : [], motivo: ok ? undefined : 'A automação só existe no macOS.' }, estado: ok ? { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false } : null, alvo: null });
const comAutomacao = (extra = {}) => base({ lerAutomacao: () => DADOS_AUTOMACAO(true), executarAutomacao: () => ({ ok: true, despertar: null, aviso: null }), ...extra });

test('R156: no macOS, Esc no ensaio abre a automação e Esc nela acaba o onboarding', async () => {
    const f = render(h(AppEstado, comAutomacao()));
    try {
        for (const t of ['\r', '\r']) await tecla(f, t);
        await tecla(f, ESC); assert.match(quadro(f), /Ensaio/);
        await tecla(f, ESC); assert.match(quadro(f), /Escreve sim/, 'depois do ensaio vem a automação');
        assert.doesNotMatch(quadro(f), /Por UC/);
        await tecla(f, ESC); assert.match(quadro(f), /Por UC/, 'Esc na automação acaba a sequência');
        await tecla(f, 'e'); await tecla(f, ESC);
        assert.match(quadro(f), /Por UC/, 'depois do onboarding, o ensaio não volta a abrir a automação');
    } finally { f.unmount(); }
});

test('R156: fora do macOS (plano não ok) a sequência salta a automação e vai ao estado', async () => {
    const f = render(h(AppEstado, comAutomacao({ lerAutomacao: () => DADOS_AUTOMACAO(false) })));
    try {
        for (const t of ['\r', '\r', ESC, ESC]) await tecla(f, t);
        assert.match(quadro(f), /Por UC/);
        assert.doesNotMatch(quadro(f), /só existe no macOS/);
    } finally { f.unmount(); }
});

test('R156: se ler a automação lança, a sequência segue para o estado sem rebentar', async () => {
    const f = render(h(AppEstado, comAutomacao({ lerAutomacao: () => { throw new Error('x'); } })));
    try {
        for (const t of ['\r', '\r', ESC, ESC]) await tecla(f, t);
        assert.match(quadro(f), /Por UC/);
    } finally { f.unmount(); }
});

test('R156: «s» nas boas-vindas salta também a automação', async () => {
    const f = render(h(AppEstado, comAutomacao()));
    try {
        await tecla(f, 's');
        assert.match(quadro(f), /Por UC/);
        await tecla(f, 'e'); await tecla(f, ESC);
        assert.match(quadro(f), /Por UC/);
        assert.doesNotMatch(quadro(f), /Escreve sim/);
    } finally { f.unmount(); }
});

test('R156: sem o ecrã do ensaio ligado, o fim das turmas não salta a automação nem o ensaio… e sem automação ligada o D130 fica como estava', async () => {
    const f = render(h(AppEstado, base()));
    try {
        for (const t of ['\r', '\r', ESC, ESC]) await tecla(f, t);
        assert.match(quadro(f), /Por UC/);
    } finally { f.unmount(); }
});
