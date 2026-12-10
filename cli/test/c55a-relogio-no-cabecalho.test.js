import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// C5.5a (AC-U3, R376): o cabeçalho lê sempre o relógio (`agora()`); a hora fixa do `dados-demo.js` (14:32) só vale com `--demo`.
// Antes, sem dados (ou no Estado em demonstração, ou nas boas-vindas) o cabeçalho mostrava «14:32» a qualquer hora do dia.
// Nenhum teste lê o `.env` nem lança nada a sério; o relógio é injetado.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const SEM = { existe: false, utilizador: false, palavraPasse: false };
const RELOGIO = () => new Date(2026, 11, 10, 9, 41, 7); // hora local 09:41:07, seja qual for o fuso da máquina
const HORA_FIXA = /14:32/;
const REAL = { ...ESTADOS_DEMO.find(e => e.id === 'sem-dados'), alvos: [{ nome: 'UC Real Inventada', simbolo: '○', estado: 'em mira', detalhe: 'x' }], contagem: '0/1', hora: '10:15', agora: '10:15:30' };

function montar(extra = {}) {
    const a = render(h(App, { semMovimento: true, agora: RELOGIO, intervaloMs: 20, ...extra }));
    const q = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, q, premir };
}

test('sem dados do núcleo o cabeçalho mostra a hora do relógio, não a do modelo', async () => {
    const m = montar({ ler: () => null });
    await esperar();
    assert.match(m.q(), /09:41/);
    assert.doesNotMatch(m.q(), HORA_FIXA);
    m.a.unmount();
});

test('nas boas-vindas e no arranque o cabeçalho mostra a hora do relógio', async () => {
    const m = montar({ ler: () => null, arranque: SEM, boasVindas: { turmasPorEscolher: 0 }, escreverCredenciais: () => ({}), relerCredenciais: () => SEM, lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 1 }) });
    await esperar();
    assert.match(m.q(), /09:41/);
    assert.doesNotMatch(m.q(), HORA_FIXA);
    for (let i = 0; i < 4; i++) await m.premir('\r'); // até ao Estado em demonstração
    assert.doesNotMatch(m.q(), HORA_FIXA);
    m.a.unmount();
});

test('a ajuda e a paleta, abertas sem dados, mostram a hora do relógio', async () => {
    const m = montar({ ler: () => null });
    await esperar();
    await m.premir('?');
    assert.match(m.q(), /09:41/);
    assert.doesNotMatch(m.q(), HORA_FIXA);
    m.a.unmount();
});

test('o relógio avança: a hora do cabeçalho acompanha o `agora()` a cada intervalo', async () => {
    let t = new Date(2026, 11, 10, 9, 41, 7);
    const m = montar({ ler: () => null, agora: () => t });
    await esperar();
    assert.match(m.q(), /09:41/);
    t = new Date(2026, 11, 10, 9, 42, 0);
    await esperar(120);
    assert.match(m.q(), /09:42/);
    m.a.unmount();
});

test('com dados reais a hora é a da leitura, não a do relógio da app', async () => {
    const m = montar({ ler: () => REAL });
    await esperar();
    assert.match(m.q(), /10:15/);
    m.a.unmount();
});

test('com `--demo` (sem `ler`) a hora fixa do modelo mantém-se', async () => {
    const m = montar({});
    await esperar();
    assert.match(m.q(), HORA_FIXA);
    m.a.unmount();
});
