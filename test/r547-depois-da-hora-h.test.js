'use strict';
// R547 (D474): depois da hora H, o agendador continua à procura de vaga nas UCs que ficaram por inscrever. Por omissão só avisa; inscrever pede
// `"depoisDaHoraH": "inscrever"` no config.json. Aqui com processos falsos, sem browser.
process.env.MOCK_BASE_URL = 'http://127.0.0.1:1';
const test = require('node:test');
const assert = require('node:assert/strict');
const { criarAvisoDoInicio, porApanhar, cacarAte, CODIGO_ABERTURA_NOVA, DIAS_DEPOIS_DA_HORA_H } = require('../src/depoisDaHoraH');
const { validarConfig } = require('../src/config');
const { lerPedidoDoAgendador } = require('../src/caca-cli');

const DIA = 86_400_000;
const CONFIG = extra => ({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00', unidadesCurriculares: [{ nome: 'UC A', opcoes: ['TP1'] }, { nome: 'UC B', opcoes: ['TP1'] }], ...extra });

/** @param {any[]} saidas os códigos com que a caça acaba (0: correu até ao fim), ou `{ codigo, durouMs }` */
function preparar(saidas, extra = {}) {
    let t = 0;
    const r = { lancadas: /** @type {any[]} */ ([]), pausas: /** @type {number[]} */ ([]), linhas: /** @type {string[]} */ ([]), avisos: /** @type {string[]} */ ([]) };
    const correr = async p => {
        const s = saidas[Math.min(r.lancadas.length, saidas.length - 1)];
        r.lancadas.push(p);
        t += s.durouMs ?? (s.codigo === 0 ? Number(p.env.CACA_ATE_MS) - t : 1000);
        return s.codigo === 0 ? { ok: true } : { ok: false, erro: 'x', codigo: s.codigo };
    };
    const pedido = { config: CONFIG(), nomes: ['UC B'], ateMs: 7 * DIA, env: { DRY_RUN: 'false' }, log: m => r.linhas.push(m), correr, agora: () => t, dormir: async ms => { r.pausas.push(ms); t += ms; }, avisar: async (a, b) => { r.avisos.push(`${a} | ${b}`); return true; }, ...extra };
    return { r, pedido };
}

test('o config: só aceita avisar, inscrever ou nada', () => {
    for (const v of [undefined, 'avisar', 'inscrever', 'nada']) assert.doesNotThrow(() => validarConfig(CONFIG({ depoisDaHoraH: v })), String(v));
    for (const v of ['sim', true, '']) assert.throws(() => validarConfig(CONFIG({ depoisDaHoraH: v })), /depoisDaHoraH/, String(v));
});

test('ficam por apanhar as UCs sem inscrição confirmada; uma simulação não conta como inscrita', () => {
    const estado = { ucs: { 'UC A': { uc: 'UC A', fase: 'confirmada', sucesso: true }, 'UC B': { uc: 'UC B', fase: 'pendente', simulado: true } } };
    assert.deepEqual(porApanhar(['UC A', 'UC B', 'UC C'], estado), ['UC B', 'UC C']);
});

test('por omissão só avisa: não leva o «--inscrever»; com o «sim» do config leva', async () => {
    const { r, pedido } = preparar([{ codigo: 0 }]);
    await cacarAte(pedido);
    assert.deepEqual(r.lancadas[0].argumentos, []);
    assert.equal(r.lancadas[0].guiao, 'src/caca-cli.js');
    assert.equal(r.lancadas[0].env.INFORESTUDANTE_UCS, JSON.stringify(['UC B']));
    assert.match(r.avisos[0], /UC B/);
    assert.match(r.avisos[0], /a inscrição é contigo/);
    const com = preparar([{ codigo: 0 }], { config: CONFIG({ depoisDaHoraH: 'inscrever' }) });
    await cacarAte(com.pedido);
    assert.deepEqual(com.r.lancadas[0].argumentos, ['--inscrever']);
    assert.match(com.r.avisos[0], /com inscrição quando abrir|inscreve-te/);
});

test('não corre em simulação, com «nada», sem UCs por apanhar, ou sem tempo', async () => {
    for (const extra of [{ env: { DRY_RUN: 'true' } }, { env: {} }, { config: CONFIG({ depoisDaHoraH: 'nada' }) }, { nomes: [] }, { ateMs: 5 * 60_000 }]) {
        const { r, pedido } = preparar([{ codigo: 0 }], extra);
        assert.equal(await cacarAte(pedido), 'nada');
        assert.equal(r.lancadas.length, 0);
        assert.deepEqual(r.avisos, []);
    }
});

test('se a caça cai, volta a lançá-la, com pausas a crescer até 15 minutos, e só até ao fim', async () => {
    const { r, pedido } = preparar([{ codigo: 1 }], { ateMs: 3 * 60 * 60_000 });
    assert.equal(await cacarAte(pedido), 'tempo');
    assert.deepEqual(r.pausas.slice(0, 6), [1, 2, 4, 8, 15, 15].map(m => m * 60_000));
    assert.equal(r.avisos.length, 2, 'um aviso no início e outro no fim, por mais vezes que caia');
    assert.match(r.avisos[1], /a procura de vaga acabou.*UC B/);
    const recupera = preparar([{ codigo: 1 }, { codigo: 1, durouMs: 60 * 60_000 }, { codigo: 0 }]);
    await cacarAte(recupera.pedido);
    assert.deepEqual(recupera.r.pausas, [60_000, 60_000], 'depois de uma hora a correr bem, a pausa recomeça');
});

test('acabou antes do tempo porque não havia mais nada a apanhar: não se lança outra vez', async () => {
    const { r, pedido } = preparar([{ codigo: 0, durouMs: 60_000 }]);
    assert.equal(await cacarAte(pedido), 'completo');
    assert.equal(r.lancadas.length, 1);
});

test('no fim diz só o que ainda falta, e nada se entretanto ficou tudo', async () => {
    const parte = preparar([{ codigo: 0 }], { nomes: ['UC A', 'UC B'], faltamAgora: () => ['UC B'] });
    await cacarAte(parte.pedido);
    assert.match(parte.r.avisos[1], /Ainda por inscrever: UC B\./);
    const tudo = preparar([{ codigo: 0 }], { faltamAgora: () => [] });
    await cacarAte(tudo.pedido);
    assert.equal(tudo.r.avisos.length, 1);
});

test('entre aberturas não avisa do fim, e o início só se diz quando muda o que falta', async () => {
    const { r, pedido } = preparar([{ codigo: 0 }], { entreAberturas: true });
    await cacarAte(pedido);
    assert.equal(r.avisos.length, 1);
    assert.match(r.avisos[0], /até perto da abertura seguinte/);
    const outra = preparar([{ codigo: 0 }], { entreAberturas: true, avisarInicio: false });
    await cacarAte(outra.pedido);
    assert.deepEqual(outra.r.avisos, []);
    assert.equal(outra.r.lancadas.length, 1);
});

test('entre aberturas diz-se uma vez por cada lista de UCs em falta; a procura final diz-se sempre', () => {
    const avisa = criarAvisoDoInicio();
    assert.deepEqual([avisa(['A', 'B'], true), avisa(['A', 'B'], true), avisa(['B'], true), avisa(['B'], true), avisa(['B'], false)], [true, false, true, false, true]);
});

test('login recusado: não insiste; uma abertura nova no config: devolve-a a quem manda', async () => {
    for (const [codigo, fim] of [[3, 'login'], [CODIGO_ABERTURA_NOVA, 'abertura']]) {
        const { r, pedido } = preparar([{ codigo }]);
        assert.equal(await cacarAte(pedido), fim);
        assert.equal(r.lancadas.length, 1);
    }
});

test('uma espera comprida entre aberturas parte-se em bocados, para o relógio dos processos não dar a volta', async () => {
    const { r, pedido } = preparar([{ codigo: 0 }], { ateMs: 60 * DIA, entreAberturas: true });
    assert.equal(await cacarAte(pedido), 'tempo');
    assert.ok(r.lancadas.length >= 9);
    assert.ok(r.lancadas.every(l => l.prazoMs < 2 ** 31));
    assert.ok(r.lancadas.every(l => l.env.CACA_ENTRE_ABERTURAS === '1'));
});

test('a caça lançada pelo agendador lê dele até quando corre e se há outra abertura à espera', () => {
    assert.equal(lerPedidoDoAgendador({}), null);
    assert.equal(lerPedidoDoAgendador({ CACA_ATE_MS: '123' }), null, 'só com a prova de que é filha do agendador');
    assert.deepEqual(lerPedidoDoAgendador({ CACA_ATE_MS: '123', SESSAO_TOKEN: 't' }), { ateMs: 123, entreAberturas: false, jaAbriuMs: 0 });
    assert.deepEqual(lerPedidoDoAgendador({ CACA_ATE_MS: '123', SESSAO_TOKEN: 't', CACA_ENTRE_ABERTURAS: '1', CACA_JA_ABRIU_MS: '99' }), { ateMs: 123, entreAberturas: true, jaAbriuMs: 99 });
    assert.equal(DIAS_DEPOIS_DA_HORA_H, 7);
});

test('549: a caça segura o sono do Mac enquanto viver, e noutro sistema não faz nada; sem o `caffeinate` corre na mesma', () => {
    const { segurarSono } = require('../src/caca-cli');
    /** @type {any[]} */
    const lancados = [];
    let solto = 0;
    const lancar = /** @type {any} */ ((/** @type {string} */ comando, /** @type {string[]} */ args) => {
        lancados.push([comando, ...args]);
        return Object.assign(new (require('node:events').EventEmitter)(), { unref: () => { solto++; } });
    });
    segurarSono('linux', lancar);
    assert.deepEqual(lancados, []);
    /** @type {any} */
    let filho;
    segurarSono('darwin', /** @type {any} */ ((/** @type {any[]} */ ...a) => (filho = /** @type {any} */ (lancar)(...a))));
    assert.deepEqual(lancados, [['caffeinate', '-i', '-w', String(process.pid)]]);
    assert.equal(solto, 1, 'não prende o processo');
    assert.doesNotThrow(() => filho.emit('error', new Error('ENOENT')));
});
