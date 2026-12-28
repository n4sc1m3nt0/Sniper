'use strict';
// R564: um aviso importante («vaga apanhada», «confirma à mão») perdia-se com um corte de rede de um segundo. Repete-se uma vez, só no que é passageiro.
const test = require('node:test');
const assert = require('node:assert/strict');
const { enviarNtfy } = require('../src/notificacoes');

const config = { notificacao: { ativa: true, ntfyTopic: 'topico-de-teste', timeoutMs: 50 } };
/** @param {(() => any)[]} respostas */
function envio(respostas) {
    let vezes = 0;
    const fetchFalso = async () => /** @type {() => any} */ (respostas[Math.min(vezes++, respostas.length - 1)])();
    return enviarNtfy(config, 'Aviso', 'corpo', () => {}, fetchFalso, async () => {}).then(ok => ({ ok, vezes }));
}
const corte = () => { throw new TypeError('fetch failed'); };

test('564: um aviso que não sai por um corte de rede ou um erro do servidor repete-se uma vez', async () => {
    assert.deepEqual(await envio([corte, () => ({ ok: true, status: 200 })]), { ok: true, vezes: 2 });
    assert.deepEqual(await envio([() => ({ ok: false, status: 503 }), () => ({ ok: true, status: 200 })]), { ok: true, vezes: 2 });
    assert.deepEqual(await envio([corte]), { ok: false, vezes: 2 }, 'nunca mais do que uma repetição');
});

test('564: uma recusa definitiva não se repete, e sem notificações não se envia nada', async () => {
    assert.deepEqual(await envio([() => ({ ok: false, status: 403 })]), { ok: false, vezes: 1 });
    assert.equal(await enviarNtfy({ notificacao: { ativa: false } }, 'a', 'b', () => {}, corte, async () => {}), false);
});
