const test = require('node:test');
const assert = require('node:assert/strict');
const { sincronizarRelogioServidor } = require('../src/relogio');
const { aquecerSessao } = require('../src/warmup');

test('sincroniza o relógio pelo cabeçalho HTTP Date usando o ponto médio do pedido', async () => {
    let chamadas = 0;
    const resultado = await sincronizarRelogioServidor('http://mock/nonio/', {
        agora: () => [1000, 1100, 1100][chamadas++],
        orcamentoMs: 0,
        fetchImpl: /** @type {any} */ (async () => ({ headers: { get: () => new Date(2000).toUTCString() } }))
    });
    // B4: uma só amostra limita o desvio a [2000 − 1100, 3000 − 1000] = [900, 2000]; o meio é 1450.
    assert.equal(resultado.sincronizado, true);
    assert.equal(resultado.offsetMs, 1450);
    assert.equal(resultado.incertezaMs, 550);
});

test('usa offset zero se o servidor não fornece Date', async () => {
    const resultado = await sincronizarRelogioServidor('http://mock/', {
        fetchImpl: /** @type {any} */ (async () => ({ headers: { get: () => null } }))
    });
    assert.equal(resultado.sincronizado, false);
    assert.equal(resultado.offsetMs, 0);
});

test('mantém sessão com keep-alive até ao alvo sem navegar fora da página', async () => {
    let agora = 0;
    let pings = 0;
    const page = { evaluate: async () => { pings++; return { status: 200, url: 'http://mock/nonio/' }; } };
    await aquecerSessao({
        page, alvoMs: 50, intervaloMs: 20, agora: () => agora,
        esperarFn: async ms => { agora += ms; }, log: () => {}
    });
    assert.equal(pings, 2);
    assert.equal(agora, 50);
});

test('renova sessão quando o keep-alive segue redirecionamento para login', async () => {
    let agora = 0;
    let navegou = '';
    let relogins = 0;
    const page = {
        evaluate: async () => ({ status: 200, url: 'http://mock/nonio/security/login.do' }),
        goto: async url => { navegou = url; }
    };
    await aquecerSessao({
        page, alvoMs: 10, intervaloMs: 5, agora: () => agora,
        esperarFn: async ms => { agora += ms; },
        recuperarSessao: async () => { relogins++; }, log: () => {}
    });
    assert.equal(navegou, 'http://mock/nonio/security/login.do');
    assert.equal(relogins, 1);
});
