const test = require('node:test');
const assert = require('node:assert/strict');
const { criarHeartbeat } = require('../src/heartbeat');

/** Os testes passam dublês (fetch, timers) em vez dos tipos reais. */
const criar = opcoes => criarHeartbeat(/** @type {any} */ (opcoes));

test('exige endereço seguro e chaves do monitor de silêncio', async () => {
    let chamadas = 0;
    const heartbeat = criar({ fetchImpl: async () => { chamadas++; return { ok: true }; } });
    assert.deepEqual(await heartbeat.iniciar(), { ok: false, motivo: 'configuração ausente ou inválida' });
    assert.equal(chamadas, 0);
});

test('envia o primeiro ping e mantém heartbeat periódico sem revelar o endpoint', async () => {
    const chamadas = [];
    let tick;
    const logs = [];
    const heartbeat = criar({
        pingUrl: 'https://hc-ping.com/segredo', pauseUrl: 'https://healthchecks.io/api/v3/checks/id/pause', apiKey: 'chave-secreta',
        fetchImpl: async (url, opcoes) => { chamadas.push([url, opcoes]); return { ok: true }; },
        agendarIntervalo: fn => { tick = fn; return 1; }, cancelarIntervalo: () => {}, log: texto => logs.push(texto)
    });
    assert.equal((await heartbeat.iniciar()).ok, true);
    tick();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(chamadas.map(c => c[0]), ['https://hc-ping.com/segredo', 'https://hc-ping.com/segredo']);
    assert.equal(logs.some(l => l.includes('segredo') || l.includes('chave-secreta')), false);
    await heartbeat.terminar(false);
    assert.equal(chamadas.at(-1)[0], 'https://hc-ping.com/segredo/fail');
});

test('na conclusão limpa o timer, envia sucesso e pausa o monitor', async () => {
    const chamadas = [];
    const heartbeat = criar({
        pingUrl: 'https://hc-ping.com/abc', pauseUrl: 'https://healthchecks.io/api/v3/checks/id/pause', apiKey: 'chave',
        fetchImpl: async (url, opcoes) => { chamadas.push([url, opcoes]); return { ok: true }; },
        agendarIntervalo: () => 9, cancelarIntervalo: id => chamadas.push(['timer', id]), log: () => {}
    });
    await heartbeat.iniciar();
    assert.equal((await heartbeat.terminar(true)).ok, true);
    assert.deepEqual(chamadas.map(c => c[0]), ['https://hc-ping.com/abc', 'timer', 'https://hc-ping.com/abc', 'https://healthchecks.io/api/v3/checks/id/pause']);
    assert.equal(chamadas.at(-1)[1].method, 'POST');
    assert.equal(chamadas.at(-1)[1].headers['X-Api-Key'], 'chave');
});

test('primeiro ping falhado não inicia intervalo nem conta como monitor ativo', async () => {
    let timerCriado = false;
    const heartbeat = criar({
        pingUrl: 'https://hc-ping.com/abc', pauseUrl: 'https://healthchecks.io/api/v3/checks/id/pause', apiKey: 'chave',
        fetchImpl: async () => ({ ok: false, status: 503 }),
        agendarIntervalo: () => { timerCriado = true; return 1; }, log: () => {}
    });
    assert.equal((await heartbeat.iniciar()).ok, false);
    assert.equal(timerCriado, false);
    assert.equal((await heartbeat.terminar(false)).ok, false);
});

test('falha ao pausar impede declarar monitor encerrado com sucesso', async () => {
    let chamada = 0;
    const heartbeat = criar({
        pingUrl: 'https://hc-ping.com/abc', pauseUrl: 'https://healthchecks.io/api/v3/checks/id/pause', apiKey: 'chave',
        fetchImpl: async () => ({ ok: ++chamada === 1 }),
        agendarIntervalo: () => 1, cancelarIntervalo: () => {}, log: () => {}
    });
    await heartbeat.iniciar();
    const resultado = await heartbeat.terminar(true);
    assert.equal(resultado.ok, false);
    assert.match(resultado.motivo, /encerrar o monitor/);
});

test('espera ping em curso antes de encerrar e pausar o monitor', async () => {
    const chamadas = [];
    let libertarPing;
    let tick;
    const heartbeat = criar({
        pingUrl: 'https://hc-ping.com/abc', pauseUrl: 'https://healthchecks.io/api/v3/checks/id/pause', apiKey: 'chave',
        fetchImpl: async url => {
            chamadas.push(url);
            if (chamadas.length === 2) return new Promise(resolve => { libertarPing = () => resolve({ ok: true }); });
            return { ok: true };
        },
        agendarIntervalo: fn => { tick = fn; return 1; }, cancelarIntervalo: () => {}, log: () => {}
    });
    await heartbeat.iniciar();
    tick();
    await new Promise(resolve => setImmediate(resolve));
    const terminar = heartbeat.terminar(true);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(chamadas.length, 2);
    libertarPing();
    assert.equal((await terminar).ok, true);
    assert.deepEqual(chamadas.slice(2), ['https://hc-ping.com/abc', 'https://healthchecks.io/api/v3/checks/id/pause']);
});
