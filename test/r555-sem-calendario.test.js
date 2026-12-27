'use strict';
// R555 (D481): cada página do site pede o calendário, e o pedido seguinte (a página da UC, ou o «Gravar») demora mais enquanto o servidor trata dele.
// O sniper não usa esse calendário: a página recebe um vazio, sem ir ao servidor. O horário que o próprio sniper pede continua a ir.
const test = require('node:test');
const assert = require('node:assert/strict');
const { arrancarMock } = require('./ajudas/mock');
const { chromiumInstalado } = require('./ajudas/browsers');
const { correrUmaVez, UCS_DO_MOCK } = require('../src/medir-abertura');
const { semCalendario } = require('../src/navegador');
const { obterFeedBruto } = require('../src/horarios');
const SEM_CHROMIUM = 'sem o Chromium do Playwright nesta máquina';

test('555: o calendário da página fica vazio sem ir ao servidor; o horário que o sniper pede vai', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const { mock, base, saida } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_CALENDARIO_MS: '50' } });
    const browser = await require('playwright').chromium.launch();
    try {
        const contexto = await browser.newContext();
        assert.equal(await semCalendario(contexto), contexto);
        const page = await contexto.newPage();
        const pedidos = () => (saida().match(/calendário da página|horário pedido/g) ?? []).length;
        await page.goto(`${base}/nonio/security/login.do`);
        await page.waitForFunction(() => /** @type {any} */ (window).eventosDoCalendario === 0);
        assert.equal(pedidos(), 0, 'o pedido da página não sai');
        await page.goto(`${base}/nonio/lista.do`); // também nas páginas seguintes
        await page.waitForFunction(() => /** @type {any} */ (window).eventosDoCalendario === 0);
        assert.equal(pedidos(), 0);
        await obterFeedBruto(page, 6);
        assert.equal(pedidos(), 1, 'o horário que o sniper pede vai ao servidor');
        assert.equal(await page.evaluate(() => fetch('/nonio/').then(r => r.status)), 200, 'os outros pedidos da página seguem');
        assert.match(await page.evaluate(() => fetch('/nonio/?de=method=actualizaDados').then(r => r.text())), /<html/, 'só o endereço do calendário');
    } finally { await browser.close(); mock.kill(); }
});

test('555: a inscrição inteira corre sem um único pedido de calendário', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const r = await correrUmaVez({ atrasoMs: 4000, ucs: [UCS_DO_MOCK[0]], doMock: { MOCK_CALENDARIO_MS: '100' } });
    assert.ok(r.medicoes[0].prontaEm !== null, r.registo.join('\n'));
    assert.deepEqual(r.doServidor.filter(l => /calendário da página/.test(l)), []);
});

test('555: se o corte do calendário falhar, a inscrição segue com ele', async () => {
    const semFuncao = {};
    assert.equal(await semCalendario(semFuncao), semFuncao);
    const falha = { addInitScript: async () => { throw new Error('não deu'); } };
    assert.equal(await semCalendario(falha), falha);
});
