const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

// R522: cada diagnóstico recebido manda um email ao dono, como as inscrições (D429): o código, o tester, a versão, o canal, que
// registos traz e o comando que o descarrega. O email não leva o conteúdo dos registos. Sem a ligação AVISO, recebe-se na mesma.
const carregar = () => import(path.join(__dirname, '..', 'site', 'worker.mjs'));
const TESTER = 'ChaveDeTesterFalsa0123456789abcdef';
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t).digest('hex');

function ambiente({ aviso = true, falha = false } = {}) {
    /** @type {any[]} */
    const enviados = [];
    /** @type {Promise<any>[]} */
    const esperas = [];
    const env = {
        RELEASES: { get: async () => null, head: async () => null },
        DIAGNOSTICOS: { put: async () => {} },
        ASSETS: { fetch: async () => new Response('site') },
        TESTERS: {
            // R530: o Worker procura primeiro um computador ligado com este sha256 e regista-lhe o último uso
            prepare: () => ({ bind: (/** @type {any[]} */ ...a) => ({ first: async () => (a[0] === sha(TESTER) ? { id: 'x', canais: 'beta', email: 'beta@exemplo.invalid' } : null), run: async () => ({ meta: { changes: 1 } }) }) })
        },
        ...(aviso ? { AVISO: { send: async (/** @type {any} */ e) => { if (falha) throw new Error('E_DELIVERY_FAILED'); enviados.push(e); } }, AVISO_PARA: 'dono@exemplo.invalid' } : {})
    };
    return { env, enviados, ctx: { waitUntil: (/** @type {Promise<any>} */ p) => esperas.push(p) }, esperar: () => Promise.all(esperas) };
}
const DIAG = JSON.stringify({ formato: 1, versao: '2.1.0-beta.522', canal: 'beta', sistema: 'darwin', ficheiros: { 'cli.log': 'Error: segredo-do-registo' } });
async function enviar(/** @type {ReturnType<typeof ambiente>} */ a, chave = TESTER) {
    const { default: w } = await carregar();
    const r = await w.fetch(new Request('https://rodrigonascimento.dev/api/diagnostico', { method: 'POST', body: DIAG, headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json' } }), a.env, a.ctx);
    await a.esperar();
    return { r, corpo: await r.json() };
}

test('522: um diagnóstico recebido avisa o dono com o código, o tester, a versão, os registos e o comando para o ler', async () => {
    const a = ambiente();
    const { r, corpo } = await enviar(a);
    assert.equal(r.status, 201);
    assert.equal(a.enviados.length, 1);
    const e = a.enviados[0];
    assert.equal(e.to, 'dono@exemplo.invalid');
    assert.equal(e.subject, `Diagnóstico novo: ${corpo.codigo} (beta@exemplo.invalid)`);
    assert.match(e.text, /2\.1\.0-beta\.522/);
    assert.match(e.text, /beta/);
    assert.match(e.text, /cli\.log/);
    assert.ok(e.text.includes(`npx wrangler r2 object get sniper-diagnosticos/${corpo.codigo}.json --remote --pipe`));
    assert.doesNotMatch(e.text, /segredo-do-registo/, 'o conteúdo dos registos não vai no email');
});

test('522: uma chave recusada não avisa; sem a ligação ou com o envio a falhar, o diagnóstico recebe-se na mesma', async () => {
    const recusada = ambiente();
    assert.equal((await enviar(recusada, 'OutraChaveDeTesterFalsa987654321zyx')).r.status, 403);
    assert.equal(recusada.enviados.length, 0);
    assert.equal((await enviar(ambiente({ aviso: false }))).r.status, 201);
    assert.equal((await enviar(ambiente({ falha: true }))).r.status, 201);
});
