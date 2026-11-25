const test = require('node:test');
const assert = require('node:assert/strict');
const { timeoutDaUC, calcularBackoff } = require('../src/resiliencia');
const { enviarPush, enviarPushSemAguardar } = require('../src/notificacoes');

test('timeout individual da UC substitui o limite global quando configurado', () => {
    assert.equal(timeoutDaUC({ timeoutEsperaMinutos: 2.5 }, 600000), 150000);
    assert.equal(timeoutDaUC({}, 600000), 600000);
});

test('backoff cresce exponencialmente, aplica jitter e respeita o máximo', () => {
    const opcoes = { baseMs: 1000, maxMs: 2500, jitterRatio: 0.25, random: () => 0.5 };
    assert.equal(calcularBackoff(1, opcoes), 1125);
    assert.equal(calcularBackoff(2, opcoes), 2250);
    assert.equal(calcularBackoff(3, opcoes), 2500);
});

test('ntfy aborta pedidos que excedem o timeout configurado', async () => {
    const logs = [];
    const config = { notificacao: { ativa: true, ntfyTopic: 'teste', timeoutMs: 20 } };
    const fetchQueNuncaTermina = /** @type {any} */ ((_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('pedido abortado')), { once: true });
    }));
    const enviado = await enviarPush(config, 'teste', 'mensagem', linha => logs.push(linha), fetchQueNuncaTermina);
    assert.equal(enviado, false);
    assert.match(logs[0], /timeout de 20 ms/);
});

test('notificação em segundo plano não é aguardada pelo chamador', async () => {
    const config = { notificacao: { ativa: true, ntfyTopic: 'teste', timeoutMs: 10 } };
    const fetchLento = /** @type {any} */ ((_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('abortado')), { once: true });
    }));
    assert.equal(enviarPushSemAguardar(config, 'teste', 'mensagem', () => {}, fetchLento), undefined);
});
