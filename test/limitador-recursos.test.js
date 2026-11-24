'use strict';
// Ronda 25: o limite de pedidos (C1.8) só trava o que carrega páginas e dados (document, xhr, fetch).
// Scripts, folhas de estilo, imagens e letras passam: uma página real tem 55 a 68 recursos e, a
// 2 pedidos por segundo, cada página demoraria meio minuto, com o «Gravar» à espera na mesma fila.
const test = require('node:test');
const assert = require('node:assert/strict');
const { instalarLimitadorPedidos } = require('../src/limitePedidos');

async function enviar(tipo) {
    let handler;
    let esperas = 0;
    let continuou = 0;
    const pagina = { route: async (_url, fn) => { handler = fn; }, unroute: async () => {} };
    await instalarLimitadorPedidos(pagina, { maxPorSegundo: 2, esperar: async () => { esperas++; } });
    const route = { continue: async () => { continuou++; }, abort: async () => {}, request: tipo === undefined ? undefined : () => ({ resourceType: () => tipo }) };
    await handler(route); // 1.º pedido: não espera
    await handler(route); // 2.º pedido: espera se estiver limitado
    return { esperas, continuou };
}

for (const tipo of ['script', 'stylesheet', 'image', 'font', 'media']) {
    test(`recurso estático «${tipo}» passa sem esperar`, async () => {
        const r = await enviar(tipo);
        assert.equal(r.esperas, 0);
        assert.equal(r.continuou, 2);
    });
}

for (const tipo of ['document', 'xhr', 'fetch']) {
    test(`«${tipo}» continua limitado`, async () => {
        const r = await enviar(tipo);
        assert.equal(r.esperas, 1);
        assert.equal(r.continuou, 2);
    });
}

test('tipo desconhecido (ou ilegível) fica limitado, por prudência', async () => {
    assert.equal((await enviar(undefined)).esperas, 1);
    assert.equal((await enviar('websocket')).esperas, 1);
});

test('os recursos estáticos não ocupam a fila dos pedidos limitados', async () => {
    let handler;
    const pagina = { route: async (_url, fn) => { handler = fn; }, unroute: async () => {} };
    const esperou = [];
    await instalarLimitadorPedidos(pagina, { maxPorSegundo: 2, agora: () => 0, esperar: async ms => { esperou.push(ms); } });
    const rota = tipo => ({ continue: async () => {}, abort: async () => {}, request: () => ({ resourceType: () => tipo }) });
    await handler(rota('document'));
    for (let i = 0; i < 60; i++) await handler(rota('script'));
    await handler(rota('document'));
    assert.equal(esperou.length, 1, 'só o 2.º documento esperou');
});
