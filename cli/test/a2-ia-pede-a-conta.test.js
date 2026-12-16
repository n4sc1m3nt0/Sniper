import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R335 (A2, D315, D316; `docs/DESIGN-iA.md`, secção 10): o iA começa pelo que falta. Sem conta (ou com ela incompleta), abrir o iA mostra primeiro o fluxo das
// credenciais (a mesma gravação das Configurações, sem ecrã novo); ao acabar, segue para o aviso do iA. Com conta completa abre o iA logo. O Esc sai sempre para o Estado.
// A palavra-passe de teste nunca pode aparecer no quadro (regra 2). Tudo com falsos: nada toca no `.env`, no site nem no config (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const SEM_CONTA = { existe: false, utilizador: false, palavraPasse: false };
const SO_UTILIZADOR = { existe: true, utilizador: true, palavraPasse: false };
const COMPLETA = { existe: true, utilizador: true, palavraPasse: true };
const SEGREDO = 'segredo-A2-nunca-no-ecra';

const montar = (conta = SEM_CONTA, extra = {}) => {
    const f = { lancamentos: 0, escritas: [], conta: { ...conta } };
    const a = render(h(App, {
        lancarAutopiloto: () => { f.lancamentos++; return { cancelar() {}, pid: 1 }; },
        escreverCredenciais: pedido => { f.escritas.push(pedido); f.conta = COMPLETA; return { criado: true }; },
        relerCredenciais: () => f.conta,
        semMovimento: true,
        ...extra
    }));
    return { a, f, quadro: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
};

test('sem conta, o Enter no estado abre as credenciais e não o aviso do iA; nada se escreve nem se lança', async () => {
    const { a, f, quadro, premir } = montar();
    try {
        await premir(ENTER);
        assert.match(quadro(), /Credenciais/);
        assert.doesNotMatch(quadro(), /site real/);
        assert.equal(f.escritas.length, 0);
        assert.equal(f.lancamentos, 0);
    } finally { a.unmount(); }
});

test('a tecla `i` também pede a conta quando falta', async () => {
    const { a, quadro, premir } = montar();
    try {
        await premir('i');
        assert.match(quadro(), /Credenciais/);
        assert.doesNotMatch(quadro(), /site real/);
    } finally { a.unmount(); }
});

test('com a conta incompleta (só o utilizador) também pede a conta', async () => {
    const { a, quadro, premir } = montar(SO_UTILIZADOR);
    try {
        await premir(ENTER);
        assert.match(quadro(), /Credenciais/);
        assert.doesNotMatch(quadro(), /site real/);
    } finally { a.unmount(); }
});

test('depois de escrever a conta o iA segue para o aviso, sem lançar nada, e a palavra-passe nunca aparece', async () => {
    const { a, f, quadro, premir } = montar();
    try {
        await premir(ENTER);
        await premir('ana');
        await premir(ENTER);
        await premir(SEGREDO);
        assert.doesNotMatch(quadro(), new RegExp(SEGREDO));
        await premir(ENTER);
        assert.deepEqual(f.escritas, [{ utilizador: 'ana', palavraPasse: SEGREDO, substituir: false }]);
        assert.doesNotMatch(quadro(), new RegExp(SEGREDO));
        assert.match(quadro(), /Credenciais guardadas/);
        await premir(ENTER);
        assert.match(quadro(), /Autopiloto · site real/);
        assert.doesNotMatch(quadro(), new RegExp(SEGREDO));
        assert.equal(f.lancamentos, 0, 'o iA só corre com o «sim» escrito');
    } finally { a.unmount(); }
});

test('o Esc nas credenciais volta ao Estado: não escreve, não abre o iA, e o Estado fica com o iA disponível', async () => {
    const { a, f, quadro, premir } = montar();
    try {
        await premir(ENTER);
        await premir(ESC);
        assert.doesNotMatch(quadro(), /Credenciais/);
        assert.doesNotMatch(quadro(), /site real/);
        assert.equal(f.escritas.length, 0);
        await premir(ENTER);
        assert.match(quadro(), /Credenciais/, 'o iA volta a pedir a conta, que continua a faltar');
    } finally { a.unmount(); }
});

test('o Esc no aviso do iA, aberto depois da conta, volta ao Estado e não às credenciais', async () => {
    const { a, quadro, premir } = montar();
    try {
        await premir(ENTER);
        await premir('ana');
        await premir(ENTER);
        await premir(SEGREDO);
        await premir(ENTER);
        await premir(ENTER);
        assert.match(quadro(), /site real/);
        await premir(ESC);
        assert.doesNotMatch(quadro(), /site real/);
        assert.doesNotMatch(quadro(), /Credenciais/);
    } finally { a.unmount(); }
});

test('com a conta completa o iA abre logo, sem passar pelas credenciais', async () => {
    const { a, f, quadro, premir } = montar(COMPLETA);
    try {
        await premir(ENTER);
        assert.match(quadro(), /site real/);
        assert.doesNotMatch(quadro(), /Credenciais/);
        assert.equal(f.escritas.length, 0);
    } finally { a.unmount(); }
});

test('sem poder escrever ou reler a conta, o iA abre como antes (nunca se fica preso)', async () => {
    for (const extra of [{ escreverCredenciais: undefined }, { relerCredenciais: undefined }]) {
        const { a, quadro, premir } = montar(SEM_CONTA, extra);
        try {
            await premir(ENTER);
            assert.match(quadro(), /site real/);
        } finally { a.unmount(); }
    }
});

test('se a leitura da conta falha, o iA abre como antes e a mensagem do erro não se mostra', async () => {
    const { a, quadro, premir } = montar(SEM_CONTA, { relerCredenciais: () => { throw new Error('segredo-do-erro'); } });
    try {
        await premir(ENTER);
        assert.match(quadro(), /site real/);
        assert.doesNotMatch(quadro(), /segredo-do-erro/);
    } finally { a.unmount(); }
});

test('se a gravação falha, o iA não segue: o Enter volta ao Estado e o iA não abre', async () => {
    const { a, f, quadro, premir } = montar(SEM_CONTA, { escreverCredenciais: () => { throw Object.assign(new Error('x'), { codigo: 'sem-espaco' }); } });
    try {
        await premir(ENTER);
        await premir('ana');
        await premir(ENTER);
        await premir(SEGREDO);
        await premir(ENTER);
        assert.match(quadro(), /Não consegui escrever/);
        assert.doesNotMatch(quadro(), new RegExp(SEGREDO));
        await premir(ENTER);
        assert.doesNotMatch(quadro(), /site real/);
        assert.equal(f.lancamentos, 0);
    } finally { a.unmount(); }
});
