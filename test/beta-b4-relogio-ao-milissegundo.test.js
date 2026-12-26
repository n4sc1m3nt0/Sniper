// B4 (decisão 3 da R440): o cabeçalho Date do servidor só tem resolução de 1 s, por isso uma única
// amostra deixa o desvio do relógio errado entre 0 e 1 s. O sincronizarRelogioServidor faz agora várias
// amostras HEAD seguidas e apanha a mudança de segundo do cabeçalho: o desvio fica dentro de ~RTT.
const test = require('node:test');
const assert = require('node:assert/strict');
const { sincronizarRelogioServidor } = require('../src/relogio');

/**
 * Servidor falso com um relógio virtual: cada pedido demora `rttMs`, e o servidor carimba o Date
 * a meio do pedido, truncado ao segundo (como no HTTP real).
 * @param {{ desvioMs: number, rttMs?: number, inicioMs?: number, dataFixa?: number, falharNaAmostra?: number, datas?: (n: number, exata: number) => number }} opcoes
 */
function servidorFalso({ desvioMs, rttMs = 40, inicioMs = 1_700_000_000_123, dataFixa, falharNaAmostra, datas }) {
    let t = inicioMs;
    let pedidos = 0;
    return {
        get pedidos() { return pedidos; },
        agora: () => t,
        esperar: async (/** @type {number} */ ms) => { t += ms; },
        fetchImpl: /** @type {any} */ (async () => {
            pedidos++;
            if (pedidos === falharNaAmostra) { t += rttMs; throw new Error('ligação recusada'); }
            const exata = t + rttMs / 2 + desvioMs;
            t += rttMs;
            const truncada = Math.floor(exata / 1000) * 1000;
            const ms = dataFixa ?? (datas ? datas(pedidos, truncada) : truncada);
            return { headers: { get: (/** @type {string} */ nome) => (nome === 'date' ? new Date(ms).toUTCString() : null) } };
        })
    };
}

test('B4: o desvio fica dentro do RTT, seja qual for a fase do segundo (uma só amostra errava até 1 s)', async () => {
    let piorErro = 0;
    for (let fase = 0; fase < 1000; fase += 37) {
        const desvioMs = 5 * 60_000 + fase;
        const servidor = servidorFalso({ desvioMs });
        const r = await sincronizarRelogioServidor('http://mock/nonio/', servidor);
        assert.equal(r.sincronizado, true);
        piorErro = Math.max(piorErro, Math.abs(r.offsetMs - desvioMs));
        assert.ok((r.incertezaMs ?? Infinity) <= 60, `incerteza ${r.incertezaMs} ms com a fase ${fase}`);
    }
    assert.ok(piorErro <= 40, `pior erro ${piorErro} ms`);
});

test('B4: também com o relógio local adiantado (desvio negativo)', async () => {
    const desvioMs = -2_345_678;
    const r = await sincronizarRelogioServidor('http://mock/', servidorFalso({ desvioMs }));
    assert.ok(Math.abs(r.offsetMs - desvioMs) <= 40, `erro ${r.offsetMs - desvioMs} ms`);
});

test('B4: para de amostrar logo depois de ver a mudança de segundo', async () => {
    const servidor = servidorFalso({ desvioMs: 500, rttMs: 40 });
    await sincronizarRelogioServidor('http://mock/', servidor);
    // Um segundo tem no máximo 1000 / (40 + 20) ≈ 17 amostras; mais do que isso é martelar o site sem ganho.
    assert.ok(servidor.pedidos >= 2 && servidor.pedidos <= 19, `${servidor.pedidos} pedidos`);
});

test('B4: sem mudança de segundo dentro do orçamento, usa o meio do intervalo e diz a incerteza', async () => {
    const servidor = servidorFalso({ desvioMs: 0, dataFixa: 1_700_000_000_000 });
    const r = await sincronizarRelogioServidor('http://mock/', { ...servidor, orcamentoMs: 300 });
    assert.equal(r.sincronizado, true);
    assert.ok(servidor.pedidos > 1 && servidor.pedidos < 10, `${servidor.pedidos} pedidos`);
    assert.ok((r.incertezaMs ?? 0) >= 300, `incerteza ${r.incertezaMs}`);
});

test('B4: uma amostra seguinte que falha não estraga a primeira', async () => {
    const desvioMs = 777;
    const r = await sincronizarRelogioServidor('http://mock/', servidorFalso({ desvioMs, falharNaAmostra: 2 }));
    assert.equal(r.sincronizado, true);
    assert.ok(Math.abs(r.offsetMs - desvioMs) <= 520, `erro ${r.offsetMs - desvioMs}`);
});

test('B4: uma amostra incoerente (Date que volta atrás, outro servidor do balanceador) é ignorada', async () => {
    const desvioMs = 250;
    const servidor = servidorFalso({ desvioMs, datas: (n, exata) => (n === 3 ? exata - 60_000 : exata) });
    const r = await sincronizarRelogioServidor('http://mock/', servidor);
    assert.equal(r.sincronizado, true);
    assert.ok(Math.abs(r.offsetMs - desvioMs) <= 40, `erro ${r.offsetMs - desvioMs}`);
});

test('B4: o agendador escreve a incerteza ao lado do desvio', () => {
    const fonte = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src', 'cicloAgendado.js'), 'utf8');
    assert.match(fonte, /incertezaMs/);
});
