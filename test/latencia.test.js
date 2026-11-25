const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { instrumentarLatencia, ehPedidoDeGravacao } = require('../src/latencia');
const { criarLimitadorPedidos, instalarLimitadorPedidos } = require('../src/limitePedidos');

test('mede uma única vez, por UC, da deteção aberta ao primeiro POST de gravação', () => {
    const listeners = {};
    const page = { on: (evento, fn) => { listeners[evento] = fn; } };
    let parede = 100_000;
    let monotono = 500;
    const logs = [];
    const medidor = instrumentarLatencia(/** @type {any} */ (page), { agora: () => parede, monotono: () => monotono, log: texto => logs.push(texto) });
    medidor.definirUC('UC A');
    medidor.marcarAberta('UC A');
    monotono += 735;
    parede += 735;
    listeners.request({ method: () => 'POST', url: () => 'https://exemplo/nonio/inscrever.do?method=submeter' });
    monotono += 500;
    listeners.request({ method: () => 'POST', url: () => 'https://exemplo/nonio/gravar.do' });
    medidor.definirUC('UC B');
    medidor.marcarAberta('UC B');
    monotono += 120;
    listeners.request({ method: () => 'GET', url: () => 'https://exemplo/nonio/inscrever.do' });
    assert.deepEqual(medidor.metricas.map(m => [m.uc, m.latenciaMs]), [['UC A', 735]]);
    assert.match(logs[0], /735 ms/);
});

test('reconhece o endpoint de inscrição mostrado na fixture real anonimizada', () => {
    const html = fs.readFileSync(path.join(__dirname, 'fixtures/real/04-tecnologias-da-informatica-e-computadores.html'), 'utf8');
    const action = /<form id="inscreverFormBean"[^>]+action="([^"]+)"/.exec(html)?.[1];
    assert.ok(action, 'fixture contém o formulário real de inscrição');
    assert.equal(ehPedidoDeGravacao('POST', `https://inforestudante.uc.pt${action}`), true);
    assert.equal(ehPedidoDeGravacao('GET', `https://inforestudante.uc.pt${action}`), false);
});

test('limita pedidos concorrentes sem rajadas acima do teto configurado', async () => {
    let agora = 0;
    const esperas = [];
    const limitador = criarLimitadorPedidos({ maxPorSegundo: 2, agora: () => agora, esperar: async ms => { esperas.push(ms); agora += ms; } });
    const partidas = await Promise.all([limitador.aguardar(), limitador.aguardar(), limitador.aguardar(), limitador.aguardar()]);
    assert.deepEqual(partidas, [0, 510, 1020, 1530]);
    assert.deepEqual(esperas, [510, 510, 510]);
});

test('valida intervalo e aplica espera ao continuar cada pedido do browser', async () => {
    assert.throws(() => criarLimitadorPedidos({ maxPorSegundo: 0 }), /entre 0 e 10/);
    let handler;
    let continua = 0;
    const pagina = { route: async (_url, fn) => { handler = fn; }, unroute: async () => {} };
    const guarda = await instalarLimitadorPedidos(pagina, { maxPorSegundo: 10, esperar: async () => {} });
    await handler({ continue: async () => { continua++; }, abort: async () => {} });
    assert.equal(continua, 1);
    await guarda.remover();
});

test('instala o limite antes de navegar e guarda latências dentro de debug', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscrever.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main()'));
    assert.ok(main.indexOf('instalarLimitadorPedidos(page') < main.indexOf('navegarComRetries(page'));
    assert.match(main, /debug\/latencias\/latencias-/);
});
