'use strict';
// R551 (D479): o ritmo adapta-se ao servidor. Sem limite fixo: enquanto ele responde bem não há pausa; uma recusa (429, 503) ou respostas muito mais lentas do
// que o costume fazem abrandar, e recupera-se depressa. O «Gravar» só espera pelo que o servidor pediu.
const test = require('node:test');
const assert = require('node:assert/strict');
const { criarRitmo, lerRetryAfter, vezDeConsultar, vezDeGravar, foiPausaPedida, ESPERA_NO_PASSO_MS } = require('../src/ritmo');

const CASA = 'https://exemplo.invalid';
function montar() {
    let mono = 1000;
    /** @type {string[]} */ const linhas = [];
    /** @type {number[]} */ const dormidas = [];
    const ritmo = criarRitmo({ baseUrl: CASA, monotono: () => mono, dormir: async ms => { dormidas.push(ms); mono += ms; }, log: m => linhas.push(m) });
    /** @type {Record<string, (x: any) => void>} */ const ouvintes = {};
    const page = { on: (/** @type {string} */ n, /** @type {any} */ f) => { ouvintes[n] = f; } };
    ritmo.ligar(page);
    const responder = (/** @type {{ status?: number, ms?: number, caminho?: string, tipo?: string, cabecalhos?: Record<string, string>, casa?: string }} */ { status = 200, ms = 50, caminho = '/nonio/lista.do', tipo = 'document', cabecalhos = {}, casa = CASA } = {}) => {
        const pedido = { url: () => casa + caminho, resourceType: () => tipo };
        ouvintes.request(pedido);
        mono += ms;
        ouvintes.response({ request: () => pedido, status: () => status, headers: () => cabecalhos });
    };
    return { ritmo, page, responder, linhas, dormidas, passa: (/** @type {number} */ ms) => { mono += ms; } };
}

test('551: o Retry-After lê-se em segundos ou em data (contada pelo relógio do servidor), e o que não se percebe não conta', () => {
    assert.equal(lerRetryAfter({ 'retry-after': '7' }), 7000);
    assert.equal(lerRetryAfter({ 'retry-after': '0' }), 0);
    assert.equal(lerRetryAfter({ date: 'Sun, 27 Dec 2026 10:00:00 GMT', 'retry-after': 'Sun, 27 Dec 2026 10:00:12 GMT' }), 12_000);
    assert.equal(lerRetryAfter({ date: 'Sun, 27 Dec 2026 10:00:00 GMT', 'retry-after': 'Sun, 27 Dec 2026 09:00:00 GMT' }), 0);
    for (const mau of /** @type {Record<string, string>[]} */ ([{}, { 'retry-after': 'logo' }, { 'retry-after': '-3' }, { 'retry-after': '' }])) assert.equal(lerRetryAfter(mau), null, JSON.stringify(mau));
});

test('551: com o servidor bem não se espera por nada, por muitos pedidos que haja', async () => {
    const m = montar();
    for (let i = 0; i < 200; i++) { m.responder(); await vezDeConsultar(m.page); await vezDeGravar(m.page); }
    assert.equal(m.ritmo.pausaMs(), 0);
    assert.equal(m.ritmo.faltaMs(), 0);
    assert.deepEqual(m.dormidas, []);
});

test('551: um 429 com prazo cumpre-se por inteiro, nas consultas e no «Gravar»', async () => {
    const m = montar();
    m.responder({ status: 429, cabecalhos: { 'retry-after': '3' } });
    assert.equal(m.ritmo.faltaMs(), 3000);
    await vezDeGravar(m.page);
    assert.deepEqual(m.dormidas, [3000]);
    await vezDeConsultar(m.page);
    assert.equal(m.ritmo.faltaMs(), 0);
    assert.match(m.linhas.join('\n'), /demasiados pedidos \(HTTP 429\).*3 s/);
});

test('551: um prazo comprido não se espera dentro de um passo: diz-se quanto falta e o passo acaba', async () => {
    const m = montar();
    m.responder({ status: 503, cabecalhos: { 'retry-after': '40' } });
    for (const vez of [vezDeConsultar, vezDeGravar]) {
        await assert.rejects(vez(m.page), erro => foiPausaPedida(erro) && /40 s/.test(/** @type {Error} */ (erro).message));
    }
    assert.deepEqual(m.dormidas, []);
    m.passa(40_000 - ESPERA_NO_PASSO_MS);
    await vezDeConsultar(m.page);
    assert.deepEqual(m.dormidas, [ESPERA_NO_PASSO_MS]);
});

test('551: sem prazo, o 429 trava as consultas cada vez mais tempo, e o «Gravar» passa à frente', async () => {
    const m = montar();
    /** @type {number[]} */ const faltas = [];
    for (let i = 0; i < 7; i++) { m.responder({ status: 429, ms: 0 }); faltas.push(m.ritmo.faltaMs()); m.passa(m.ritmo.faltaMs()); }
    assert.deepEqual(faltas, [500, 1000, 2000, 4000, 8000, 8000, 8000]);
    m.responder({ status: 429, ms: 0 });
    await vezDeGravar(m.page);
    assert.deepEqual(m.dormidas, [], 'o servidor não pediu para esperar: a gravação não se atrasa');
});

test('551: depois de um 429 as consultas ficam espaçadas, cada vez mais se ele voltar, e o espaço desaparece com o tempo', async () => {
    const m = montar();
    m.responder({ status: 429, cabecalhos: { 'retry-after': '0' }, ms: 0 });
    const espaco = async () => { await vezDeConsultar(m.page); const antes = m.dormidas.length; await vezDeConsultar(m.page); return m.dormidas.length > antes ? m.dormidas[m.dormidas.length - 1] : 0; };
    assert.equal(await espaco(), 250);
    m.responder({ ms: 0 });
    assert.equal(await espaco(), 250, 'uma resposta boa não chega: o ritmo que ele recusou não se repete logo');
    m.responder({ status: 429, cabecalhos: { 'retry-after': '0' }, ms: 0 });
    assert.equal(await espaco(), 500);
    for (let i = 0; i < 6; i++) m.responder({ status: 429, cabecalhos: { 'retry-after': '0' }, ms: 0 });
    assert.equal(await espaco(), 2000, 'tem teto');
    for (const esperado of [1000, 500, 250, 125, 0]) { m.passa(15_000); m.responder({ ms: 0 }); assert.equal(await espaco(), esperado); }
});

test('551: um 503 aumenta a pausa entre voltas, com teto, e a primeira resposta boa acaba com ela', () => {
    const m = montar();
    const pausas = [];
    for (const status of [503, 502, 504, 503, 503, 503]) { m.responder({ status }); pausas.push(m.ritmo.pausaMs()); }
    assert.deepEqual(pausas, [200, 400, 800, 1600, 2000, 2000]);
    assert.equal(m.ritmo.faltaMs(), 0, 'sem prazo pedido, só a pausa entre voltas cresce');
    m.responder();
    assert.equal(m.ritmo.pausaMs(), 0);
});

test('551: respostas muito mais lentas do que o costume dessa página abrandam um pouco; uma página que é sempre lenta não', () => {
    const m = montar();
    for (let i = 0; i < 10; i++) { m.responder({ ms: 60 }); m.responder({ ms: 1200, caminho: '/nonio/inscrever.do' }); }
    assert.equal(m.ritmo.pausaMs(), 0, 'cada página compara-se consigo');
    m.responder({ ms: 400 });
    assert.equal(m.ritmo.pausaMs(), 0, 'mais lenta, mas ainda rápida');
    m.responder({ ms: 900 });
    assert.equal(m.ritmo.pausaMs(), 200);
    for (let i = 0; i < 4; i++) m.responder({ ms: 5000, caminho: '/nonio/inscrever.do' });
    assert.equal(m.ritmo.pausaMs(), 500, 'tem teto: a hora H é quando toda a gente entra');
    m.responder({ ms: 60 });
    assert.equal(m.ritmo.pausaMs(), 0);
});

test('551: os redirecionamentos não contam para o tempo de costume, nem os outros sites para nada', () => {
    const m = montar();
    for (let i = 0; i < 10; i++) m.responder({ status: 302, ms: 20 });
    for (let i = 0; i < 3; i++) m.responder({ ms: 1100 });
    assert.equal(m.ritmo.pausaMs(), 0);
    m.responder({ status: 429, casa: 'https://outro.invalid', cabecalhos: { 'retry-after': '60' } });
    assert.equal(m.ritmo.faltaMs(), 0);
    m.responder({ status: 503, tipo: 'image' });
    assert.equal(m.ritmo.pausaMs(), 0, 'uma imagem em falta não é o servidor em baixo');
    m.responder({ status: 429, tipo: 'image', ms: 0 });
    assert.equal(m.ritmo.faltaMs(), 500, 'um 429 conta seja no que for');
});

test('551: um prazo mais curto não apaga um mais comprido, e o ritmo passa para a página nova', async () => {
    const m = montar();
    m.responder({ status: 429, ms: 0, cabecalhos: { 'retry-after': '20' } });
    m.responder({ status: 429, ms: 0, cabecalhos: { 'retry-after': '1' } });
    assert.equal(m.ritmo.faltaMs(), 20_000);
    const nova = { on() {} };
    m.ritmo.ligar(nova);
    await assert.rejects(vezDeConsultar(nova), foiPausaPedida);
});

test('551: uma rajada de 429 (os ficheiros de uma página) é uma recusa só', () => {
    const m = montar();
    for (let i = 0; i < 40; i++) m.responder({ status: 429, tipo: 'image', ms: 1 });
    assert.ok(m.ritmo.faltaMs() <= 500);
    assert.equal(m.linhas.length, 1);
    m.passa(500);
    m.responder({ status: 429, ms: 0 });
    assert.equal(m.ritmo.faltaMs(), 1000);
});

test('551: uma página sem ritmo (as leituras avulsas) não espera; e uma resposta que não se consegue ler não derruba nada', async () => {
    await vezDeConsultar({});
    await vezDeGravar(null);
    const ritmo = criarRitmo({ baseUrl: CASA });
    /** @type {any} */ const o = {};
    ritmo.ligar({ on: (/** @type {string} */ n, /** @type {any} */ f) => { o[n] = f; } });
    o.response({ request: () => { throw new Error('já fechou'); } });
    o.response({ request: () => ({ url: () => 'about:blank', resourceType: () => 'document' }), status: () => 200, headers: () => ({}) });
    assert.equal(ritmo.faltaMs(), 0);
});
