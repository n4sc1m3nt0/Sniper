'use strict';
// P5c-3b (C3.11, D273, D275): o detalhe de uma medida guardada diz há quanto tempo foi medida; uma medida que passou das 24 h diz isso em vez de «ainda não foi visto».
const test = require('node:test');
const assert = require('node:assert/strict');
const { avaliarProntidao } = require('../src/prontidao');
const { datasDasMedidas, medidasParaEntradas } = require('../src/prontidaoEstado');
const { reunirEntradas } = require('../src/prontidao-cli');

const AGORA = new Date('2026-12-06T10:00:00.000Z');
const antes = (/** @type {number} */ h) => new Date(AGORA.getTime() - h * 3600e3).toISOString();
const item = (/** @type {any} */ r, /** @type {string} */ id) => r.itens.find((/** @type {any} */ i) => i.id === id);

test('datasDasMedidas separa as recentes (até 24 h) das antigas, e ignora as do futuro', () => {
    const d = datasDasMedidas({ sessao: { medidoEm: antes(3) }, cadeias: { medidoEm: antes(30) }, alertas: { medidoEm: antes(-1) }, proposta: { medidoEm: 'lixo' } }, { agora: AGORA });
    assert.deepEqual(d.recentes, { sessao: antes(3) });
    assert.deepEqual(d.antigas, { cadeias: antes(30) });
    assert.equal(d.agora, AGORA);
});

test('uma medida recente mostra «medido há X» no detalhe, em horas ou em «menos de 1 hora»', () => {
    const entradas = { sessao: { valida: true }, proposta: { bate: true }, datas: { agora: AGORA, recentes: { sessao: antes(3.4), proposta: antes(0.2) }, antigas: {} } };
    const r = avaliarProntidao(entradas);
    assert.match(item(r, 'sessao').detalhe, /válida.*medido há 3 horas/);
    assert.match(item(r, 'proposta').detalhe, /medido há menos de 1 hora/);
    assert.match(avaliarProntidao({ sessao: { valida: true }, datas: { agora: AGORA, recentes: { sessao: antes(1) }, antigas: {} } }).itens[3].detalhe, /há 1 hora\b/);
});

test('o que não vem de uma medida guardada não leva data', () => {
    const r = avaliarProntidao({ ambiente: { utilizador: true, password: true }, sessao: { valida: true }, datas: { agora: AGORA, recentes: { sessao: antes(2) }, antigas: {} } });
    assert.doesNotMatch(item(r, 'ambiente').detalhe, /medido há/);
});

test('uma medida antiga continua por ver e diz há quanto tempo foi a última, em horas ou dias', () => {
    const r = avaliarProntidao({ datas: { agora: AGORA, recentes: {}, antigas: { sessao: antes(30), cadeias: antes(72) } } });
    assert.equal(item(r, 'sessao').estado, 'por-ver');
    assert.match(item(r, 'sessao').detalhe, /última medida.*há 30 horas.*24 h/);
    assert.match(item(r, 'cadeias').detalhe, /há 3 dias/);
    assert.equal(item(r, 'alertas').detalhe, 'ainda não foi visto', 'sem medida nenhuma: o texto de sempre');
    assert.equal(r.veredicto, 'incompleto');
});

test('a data nunca muda o estado nem o veredicto', () => {
    const sem = avaliarProntidao({ sessao: { valida: false } });
    const com = avaliarProntidao({ sessao: { valida: false }, datas: { agora: AGORA, recentes: { sessao: antes(2) }, antigas: {} } });
    assert.equal(item(com, 'sessao').estado, item(sem, 'sessao').estado);
    assert.equal(com.veredicto, sem.veredicto);
});

test('a vista junta as datas às entradas e a medidasParaEntradas fica como estava', async () => {
    const medidas = { sessao: { valida: true, medidoEm: antes(5) }, cadeias: { seguro: true, combinacoes: 0, contraInscritas: 0, semAulas: 0, medidoEm: antes(40) } };
    const e = await reunirEntradas({ env: {}, sincronizar: async () => ({ sincronizado: true, offsetMs: 0 }), inspecionar: () => ({ ok: true, verificacoes: [] }), lerMedidas: () => medidas, agora: AGORA });
    assert.deepEqual(e.datas.recentes, { sessao: antes(5) });
    assert.deepEqual(e.datas.antigas, { cadeias: antes(40) });
    assert.deepEqual(Object.keys(medidasParaEntradas(medidas, { agora: AGORA })), ['sessao']);
    assert.match(item(avaliarProntidao(e), 'sessao').detalhe, /medido há 5 horas/);
});

test('a data só se junta a quem tem a medida: sem entrada não há «medido há» e uma antiga não apaga o que já tem valor', () => {
    const semEntrada = avaliarProntidao({ datas: { agora: AGORA, recentes: { sessao: antes(2) }, antigas: {} } });
    assert.equal(item(semEntrada, 'sessao').detalhe, 'ainda não foi visto');
    const comEntrada = avaliarProntidao({ sessao: { valida: true }, datas: { agora: AGORA, recentes: {}, antigas: { sessao: antes(30) } } });
    assert.equal(item(comEntrada, 'sessao').estado, 'verde');
    assert.doesNotMatch(item(comEntrada, 'sessao').detalhe, /última medida/);
});

test('sem nenhuma medida guardada a vista não acrescenta `datas`', async () => {
    const e = await reunirEntradas({ env: {}, sincronizar: async () => ({ sincronizado: true, offsetMs: 0 }), inspecionar: () => ({ ok: true, verificacoes: [] }), lerMedidas: () => ({}), agora: AGORA });
    assert.equal('datas' in e, false);
});
