'use strict';
// C3.7: `preflight --email` envia um email de teste; `--ntfy` envia só ntfy. Sem rede: `fetch` injetado.
const test = require('node:test');
const assert = require('node:assert/strict');
const { testarCanaisAlerta } = require('../src/preflight');

const CHAVE = 're_chave_secreta_de_teste';
/** @type {Record<string, string | undefined>} */
const ENV = { INFORESTUDANTE_EMAIL_API_KEY: CHAVE };

/** @returns {any} */
const config = (/** @type {any} */ email = { ativo: true, para: 'aluno@exemplo.pt', de: 'bot@exemplo.pt' }) =>
    ({ notificacao: { ativa: true, ntfyTopic: 'topico', timeoutMs: 50, email } });

function montar(respostas = {}) {
    const chamadas = [];
    const registos = [];
    const logs = [];
    const fetchImpl = /** @type {any} */ (async url => {
        chamadas.push(String(url));
        const estado = String(url).includes('resend') ? (respostas.email ?? 200) : (respostas.ntfy ?? 200);
        return { ok: estado < 300, status: estado };
    });
    const registar = (nome, estado, detalhe = '') => registos.push({ nome, estado, detalhe });
    const correr = (cfg, opcoes, env = ENV) => testarCanaisAlerta({ config: cfg, ...opcoes, env, fetchImpl, registar, log: l => logs.push(l) });
    return { chamadas, registos, logs, correr };
}
const estadoDe = (registos, nome) => registos.find(r => r.nome === nome)?.estado;

test('--email envia só o email e regista OK', async () => {
    const { chamadas, registos, correr } = montar();
    await correr(config(), { testarEmail: true });
    assert.deepEqual(chamadas, ['https://api.resend.com/emails']);
    assert.equal(estadoDe(registos, 'Notificação email'), 'OK');
    assert.equal(estadoDe(registos, 'Notificação ntfy'), 'IGNORADO');
});

test('--ntfy envia só o ntfy, mesmo com o email configurado', async () => {
    const { chamadas, registos, correr } = montar();
    await correr(config(), { testarNtfy: true });
    assert.deepEqual(chamadas, ['https://ntfy.sh/topico']);
    assert.equal(estadoDe(registos, 'Notificação ntfy'), 'OK');
    assert.equal(estadoDe(registos, 'Notificação email'), 'IGNORADO');
});

test('sem flags não envia nada e diz como testar', async () => {
    const { chamadas, registos, correr } = montar();
    await correr(config(), {});
    assert.equal(chamadas.length, 0);
    assert.match(registos.find(r => r.nome === 'Notificação email').detalhe, /--email/);
    assert.match(registos.find(r => r.nome === 'Notificação ntfy').detalhe, /--ntfy/);
});

test('--email com o email desligado ou sem secção: IGNORADO, sem pedido', async () => {
    for (const cfg of [config({ ativo: false, para: 'a@b.pt', de: 'c@d.pt' }), config(null), { notificacao: { ativa: false } }, {}]) {
        const { chamadas, registos, correr } = montar();
        await correr(cfg, { testarEmail: true });
        assert.equal(chamadas.length, 0);
        assert.equal(estadoDe(registos, 'Notificação email'), 'IGNORADO');
    }
});

test('--email com o email ativo mas sem chave no ambiente: FALHA, sem pedido, a dizer o nome da variável', async () => {
    const { chamadas, registos, correr } = montar();
    await correr(config(), { testarEmail: true }, {});
    assert.equal(chamadas.length, 0);
    assert.equal(estadoDe(registos, 'Notificação email'), 'FALHA');
    assert.match(registos.find(r => r.nome === 'Notificação email').detalhe, /INFORESTUDANTE_EMAIL_API_KEY/);
});

test('--email com resposta de erro: FALHA, e a chave nunca aparece no registo nem nos logs', async () => {
    const { registos, logs, correr } = montar({ email: 403 });
    await correr(config(), { testarEmail: true });
    assert.equal(estadoDe(registos, 'Notificação email'), 'FALHA');
    const tudo = JSON.stringify(registos) + logs.join('\n');
    assert.ok(!tudo.includes(CHAVE));
    assert.match(logs.join('\n'), /403/);
});

test('--ntfy e --email juntos testam os dois canais, cada um com o seu resultado', async () => {
    const { chamadas, registos, correr } = montar({ ntfy: 500 });
    await correr(config(), { testarNtfy: true, testarEmail: true });
    assert.equal(chamadas.length, 3, 'o ntfy repete-se uma vez (R564)');
    assert.equal(estadoDe(registos, 'Notificação ntfy'), 'FALHA');
    assert.equal(estadoDe(registos, 'Notificação email'), 'OK');
});

test('B1: email ativo sem chave é FALHA mesmo sem --email, para o go/no-go o apanhar', async () => {
    const { chamadas, registos, correr } = montar();
    await correr(config(), {}, {});
    assert.equal(chamadas.length, 0);
    assert.equal(estadoDe(registos, 'Notificação email'), 'FALHA');
    assert.match(registos.find(r => r.nome === 'Notificação email').detalhe, /INFORESTUDANTE_EMAIL_API_KEY/);
});

test('B1: email desligado sem chave continua IGNORADO (não bloqueia quem não usa email)', async () => {
    const { registos, correr } = montar();
    await correr(config({ ativo: false, para: 'a@b.pt', de: 'c@d.pt' }), {}, {});
    assert.equal(estadoDe(registos, 'Notificação email'), 'IGNORADO');
});

test('B1: com a chave presente e sem --email continua IGNORADO e sem pedidos', async () => {
    const { chamadas, registos, correr } = montar();
    await correr(config(), {});
    assert.equal(chamadas.length, 0);
    assert.equal(estadoDe(registos, 'Notificação email'), 'IGNORADO');
});
