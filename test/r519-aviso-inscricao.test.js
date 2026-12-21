const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R519 (D429, o dono: «Faz com que me avise por e-mail»): cada inscrição nova de beta tester manda um email ao dono, pelo envio de
// email da Cloudflare (ligação AVISO). O destino é um segredo do Worker (AVISO_PARA), para o email pessoal não ir para o repositório.
// O aviso nunca estraga a inscrição: se falhar, a pessoa fica inscrita na mesma. Uma inscrição repetida ou de um robô não avisa.
const RAIZ = path.join(__dirname, '..');
const carregar = () => import(path.join(RAIZ, 'site', 'worker.mjs'));
const PARA = 'dono@exemplo.invalid';

function ambiente({ falha = false, semLigacao = false, semDestino = false } = {}) {
    /** @type {string[]} */
    const emails = [];
    /** @type {any[]} */
    const enviados = [];
    return {
        enviados,
        TESTERS: {
            prepare: (/** @type {string} */ sql) => ({
                bind: (/** @type {any[]} */ ...args) => ({
                    run: async () => {
                        assert.match(sql, /^INSERT/);
                        const nova = !emails.includes(args[0]);
                        if (nova) emails.push(args[0]);
                        return { success: true, meta: { changes: nova ? 1 : 0 } };
                    }
                })
            })
        },
        ...(semLigacao ? {} : { AVISO: { send: async (/** @type {any} */ m) => { if (falha) throw Object.assign(new Error('falhou'), { code: 'E_DELIVERY_FAILED' }); enviados.push(m); return { messageId: 'x' }; } } }),
        ...(semDestino ? {} : { AVISO_PARA: PARA })
    };
}
/** Um contexto de execução falso: guarda as promessas do waitUntil. */
function contexto() {
    /** @type {Promise<any>[]} */
    const espera = [];
    return { espera, waitUntil: (/** @type {Promise<any>} */ p) => { espera.push(p); } };
}
async function inscrever(/** @type {Record<string, string>} */ campos, env = ambiente(), ctx = contexto()) {
    const { default: w } = await carregar();
    const corpo = new URLSearchParams(campos);
    const r = await w.fetch(new Request('https://rodrigonascimento.dev/api/testers', { method: 'POST', body: corpo, headers: { 'content-type': 'application/x-www-form-urlencoded' } }), env, ctx);
    await Promise.all(ctx.espera);
    return { r, env, ctx };
}
const NOVA = { email: 'Nova@Exemplo.Invalid', sistema: 'linux', aceito: 'sim' };

test('519: uma inscrição nova manda um email ao dono, com o email, o sistema e onde aprovar (o /dev, desde a R530)', async () => {
    const { r, env, ctx } = await inscrever(NOVA);
    assert.equal(r.status, 303);
    assert.equal(ctx.espera.length, 1, 'o envio corre depois da resposta (waitUntil)');
    assert.equal(env.enviados.length, 1);
    const m = env.enviados[0];
    assert.equal(m.to, PARA);
    assert.match(typeof m.from === 'string' ? m.from : m.from.email, /@rodrigonascimento\.dev$/);
    assert.match(m.subject, /inscri/i);
    assert.match(m.text, /nova@exemplo\.invalid/);
    assert.match(m.text, /Linux/);
    assert.match(m.text, /https:\/\/rodrigonascimento\.dev\/dev/);
    assert.doesNotMatch(m.text, /testers -- aprovar/);
});

test('519: uma inscrição repetida ou de um robô não avisa', async () => {
    const env = ambiente();
    await inscrever(NOVA, env);
    await inscrever(NOVA, env);
    assert.equal(env.enviados.length, 1, 'o mesmo email outra vez não avisa');
    await inscrever({ ...NOVA, email: 'robo@exemplo.invalid', site: 'http://spam.invalid' }, env);
    assert.equal(env.enviados.length, 1);
});

test('519: se o aviso falhar, ou faltar a ligação ou o destino, a inscrição fica feita na mesma', async () => {
    for (const o of [{ falha: true }, { semLigacao: true }, { semDestino: true }]) {
        const { r, env } = await inscrever(NOVA, ambiente(o));
        assert.equal(r.status, 303, JSON.stringify(o));
        assert.equal(env.enviados.length, 0);
    }
});

test('519: o wrangler.json liga o envio de email só do remetente dos avisos, e o email pessoal não está no repositório', () => {
    const texto = fs.readFileSync(path.join(RAIZ, 'site', 'wrangler.json'), 'utf8');
    const w = JSON.parse(texto);
    const ligacao = (w.send_email || []).find((/** @type {any} */ b) => b.name === 'AVISO');
    assert.ok(ligacao, 'a ligação AVISO');
    assert.deepEqual(ligacao.allowed_sender_addresses, ['avisos@rodrigonascimento.dev']);
    assert.doesNotMatch(texto, /gmail/i);
});
