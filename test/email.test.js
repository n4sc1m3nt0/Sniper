'use strict';
// C3.7 / D4: alerta por email além do ntfy. Sem rede: o `fetch` é sempre injetado.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { enviarEmail, reiniciarAvisos } = require('../src/email');
const { enviarPush } = require('../src/notificacoes');
const { validarConfig } = require('../src/config');

const CHAVE = 're_chave_secreta_de_teste';
const ENV = { INFORESTUDANTE_EMAIL_API_KEY: CHAVE };
const emailConfig = { ativo: true, para: 'aluno@exemplo.pt', de: 'bot@exemplo.pt' };
/** @returns {any} */
const config = (extra = {}) => ({ notificacao: { ativa: true, ntfyTopic: 'topico', timeoutMs: 50, email: emailConfig, ...extra } });

function fetchRegisto(respostas = {}) {
    const chamadas = [];
    const impl = /** @type {any} */ (async (url, opcoes) => {
        chamadas.push({ url: String(url), opcoes });
        const estado = String(url).includes('resend') ? (respostas.email ?? 200) : (respostas.ntfy ?? 200);
        return { ok: estado >= 200 && estado < 300, status: estado };
    });
    return { chamadas, impl };
}

test('enviarEmail faz um POST à API com a chave no cabeçalho e o conteúdo em JSON', async () => {
    const { chamadas, impl } = fetchRegisto();
    const ok = await enviarEmail(config(), 'Título', 'Corpo', () => {}, impl, ENV);
    assert.equal(ok, true);
    assert.equal(chamadas.length, 1);
    assert.equal(chamadas[0].url, 'https://api.resend.com/emails');
    assert.equal(chamadas[0].opcoes.method, 'POST');
    assert.equal(chamadas[0].opcoes.headers.Authorization, `Bearer ${CHAVE}`);
    assert.deepEqual(JSON.parse(chamadas[0].opcoes.body), { from: 'bot@exemplo.pt', to: ['aluno@exemplo.pt'], subject: 'Título', text: 'Corpo' });
});

test('enviarEmail não faz nenhum pedido sem email ativo, sem chave ou sem destinatário', async () => {
    const { chamadas, impl } = fetchRegisto();
    assert.equal(await enviarEmail(config({ email: { ...emailConfig, ativo: false } }), 't', 'c', () => {}, impl, ENV), false);
    assert.equal(await enviarEmail(config(), 't', 'c', () => {}, impl, {}), false);
    assert.equal(await enviarEmail(config({ email: { ativo: true, de: 'bot@exemplo.pt' } }), 't', 'c', () => {}, impl, ENV), false);
    assert.equal(await enviarEmail({ notificacao: { ativa: false, email: emailConfig } }, 't', 'c', () => {}, impl, ENV), false);
    assert.equal(await enviarEmail({}, 't', 'c', () => {}, impl, ENV), false);
    assert.equal(chamadas.length, 0);
});

test('enviarEmail: HTTP de erro devolve false, regista o estado e nunca a chave', async () => {
    const { impl } = fetchRegisto({ email: 403 });
    const logs = [];
    assert.equal(await enviarEmail(config(), 'Título', 'c', l => logs.push(l), impl, ENV), false);
    assert.match(logs.join('\n'), /403/);
    assert.ok(!logs.join('\n').includes(CHAVE));
});

test('enviarEmail: um erro de rede cuja mensagem traz a chave não a deixa passar para o registo', async () => {
    const logs = [];
    const fetchFalha = /** @type {any} */ (async () => { throw new Error(`falhou com ${CHAVE}`); });
    assert.equal(await enviarEmail(config(), 't', 'c', l => logs.push(l), fetchFalha, ENV), false);
    assert.ok(!logs.join('\n').includes(CHAVE));
});

test('enviarEmail respeita o timeout', async () => {
    const logs = [];
    const fetchLento = /** @type {any} */ ((_u, { signal }) => new Promise((_r, rej) => signal.addEventListener('abort', () => rej(new Error('abortado')), { once: true })));
    assert.equal(await enviarEmail(config(), 't', 'c', l => logs.push(l), fetchLento, ENV), false);
    assert.match(logs.join('\n'), /timeout de 50 ms/);
});

test('enviarPush envia ntfy e email; sucesso se algum canal entregar', async () => {
    const { chamadas, impl } = fetchRegisto();
    assert.equal(await enviarPush(config(), 't', 'c', () => {}, impl, ENV), true);
    assert.deepEqual(chamadas.map(c => new URL(c.url).host).sort(), ['api.resend.com', 'ntfy.sh']);
});

test('enviarPush: se o ntfy falha, o email segue e o resultado é true', async () => {
    const { chamadas, impl } = fetchRegisto({ ntfy: 500 });
    assert.equal(await enviarPush(config(), 't', 'c', () => {}, impl, ENV), true);
    assert.equal(chamadas.length, 3, 'o ntfy repete-se uma vez (R564)');
});

test('enviarPush: se o email falha, o ntfy não é afetado', async () => {
    const { impl } = fetchRegisto({ email: 500 });
    assert.equal(await enviarPush(config(), 't', 'c', () => {}, impl, ENV), true);
});

test('enviarPush: com os dois canais a falhar devolve false', async () => {
    const { impl } = fetchRegisto({ ntfy: 500, email: 500 });
    assert.equal(await enviarPush(config(), 't', 'c', () => {}, impl, ENV), false);
});

test('enviarPush: só email (sem ntfyTopic) também funciona', async () => {
    const { chamadas, impl } = fetchRegisto();
    const c = config(); delete c.notificacao.ntfyTopic;
    assert.equal(await enviarPush(c, 't', 'c', () => {}, impl, ENV), true);
    assert.deepEqual(chamadas.map(x => new URL(x.url).host), ['api.resend.com']);
});

test('enviarPush sem email configurado comporta-se como antes (só ntfy)', async () => {
    const { chamadas, impl } = fetchRegisto();
    const c = config(); delete c.notificacao.email;
    assert.equal(await enviarPush(c, 't', 'c', () => {}, impl, ENV), true);
    assert.equal(chamadas.length, 1);
    assert.equal(new URL(chamadas[0].url).host, 'ntfy.sh');
});

/** @returns {any} */
const base = () => ({
    unidadesCurriculares: [{ nome: 'UC exemplo', opcoes: ['TP1'] }],
    notificacao: { ativa: true, ntfyTopic: 'topico', email: { ativo: true, para: 'aluno@exemplo.pt', de: 'bot@exemplo.pt' } }
});

test('config: email ativo válido passa; sem ntfyTopic passa se o email estiver ativo', () => {
    validarConfig(base());
    const c = base(); delete c.notificacao.ntfyTopic;
    validarConfig(c);
});

test('config: email ativo exige `para` e `de` válidos e recusa PREENCHER', () => {
    for (const mexer of [
        c => { delete c.notificacao.email.para; },
        c => { c.notificacao.email.para = 'sem-arroba'; },
        c => { delete c.notificacao.email.de; },
        c => { c.notificacao.email.de = 'PREENCHER@exemplo.pt'; },
        c => { c.notificacao.email = 'x'; },
        c => { c.notificacao.email.ativo = 'sim'; }
    ]) {
        const c = base(); mexer(c);
        assert.throws(() => validarConfig(c), /notificacao\.email/);
    }
});

test('config: a chave da API nunca é aceite no config.json', () => {
    const c = base(); c.notificacao.email.apiKey = 'x';
    assert.throws(() => validarConfig(c), /\.env|INFORESTUDANTE_EMAIL_API_KEY/);
});

test('config.example.json traz a secção de email desligada e .env.example a variável da chave', () => {
    const raiz = path.join(__dirname, '..');
    const exemplo = JSON.parse(fs.readFileSync(path.join(raiz, 'config.example.json'), 'utf8'));
    assert.equal(exemplo.notificacao.email.ativo, false);
    assert.equal(exemplo.notificacao.email.apiKey, undefined);
    assert.match(fs.readFileSync(path.join(raiz, '.env.example'), 'utf8'), /^INFORESTUDANTE_EMAIL_API_KEY=$/m);
});

test('B1: email ativo sem chave avisa no registo, uma só vez por execução, com o nome da variável', async () => {
    reiniciarAvisos();
    const { chamadas, impl } = fetchRegisto();
    const logs = [];
    assert.equal(await enviarEmail(config(), 't', 'c', l => logs.push(l), impl, {}), false);
    assert.equal(await enviarEmail(config(), 't', 'c', l => logs.push(l), impl, {}), false);
    assert.equal(chamadas.length, 0);
    assert.equal(logs.length, 1);
    assert.match(logs[0], /INFORESTUDANTE_EMAIL_API_KEY/);
    assert.match(logs[0], /email/i);
});

test('B1: sem aviso quando o email está desligado ou a chave existe', async () => {
    reiniciarAvisos();
    const { impl } = fetchRegisto();
    const logs = [];
    await enviarEmail(config({ email: { ...emailConfig, ativo: false } }), 't', 'c', l => logs.push(l), impl, {});
    await enviarEmail({ notificacao: { ativa: false, email: emailConfig } }, 't', 'c', l => logs.push(l), impl, {});
    await enviarEmail({}, 't', 'c', l => logs.push(l), impl, {});
    await enviarEmail(config(), 't', 'c', l => logs.push(l), impl, ENV);
    assert.deepEqual(logs, []);
});
