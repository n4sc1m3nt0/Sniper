const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

// (harness copiado do r521-worker-conta) R521 (D431): o portal dos testers pede ao Worker a sua chave de download (`POST /api/conta/chave`) e apaga a conta
// (`DELETE /api/conta`). O Worker só aceita uma sessão do Supabase verdadeira: um JWT assinado pelas chaves públicas do projeto
// (JWKS), dentro da validade, do emissor certo e para utilizadores com sessão. A chave só nasce para um perfil aprovado; na D1 fica
// só o sha256 dela. Aqui o Supabase e a D1 são falsos, e a chave de assinatura é gerada no próprio teste.
const carregar = () => import(path.join(__dirname, '..', 'site', 'worker.mjs'));
const URL_SB = 'https://projeto.supabase.invalid';
const ID = '6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f';
const b64 = (/** @type {Buffer|string} */ b) => Buffer.from(b).toString('base64url');

const par = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const outro = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const JWKS = { keys: [{ ...par.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'ES256', use: 'sig' }] };

/** Um JWT ES256 como o do Supabase. */
function jwt(/** @type {Record<string, any>} */ extra = {}, { chave = par.privateKey, kid = 'k1', alg = 'ES256' } = {}) {
    const agora = Math.floor(Date.now() / 1000);
    const cabeca = b64(JSON.stringify({ alg, kid, typ: 'JWT' }));
    const corpo = b64(JSON.stringify({ sub: ID, email: 'tester@exemplo.invalid', role: 'authenticated', aud: 'authenticated', iss: `${URL_SB}/auth/v1`, exp: agora + 600, iat: agora, ...extra }));
    const assinatura = crypto.sign('sha256', Buffer.from(`${cabeca}.${corpo}`), { key: chave, dsaEncoding: 'ieee-p1363' });
    return `${cabeca}.${corpo}.${alg === 'none' ? '' : b64(assinatura)}`;
}

function mundo({ estado = 'aprovado', canais = ['beta'], criado = '2026-12-01T10:00:00+00:00' } = {}) {
    /** @type {any[]} */
    const d1 = [];
    /** @type {string[]} */
    const pedidosSb = [];
    const original = globalThis.fetch;
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url, /** @type {RequestInit} */ op = {}) => {
        const u = String(url);
        const h = new Headers(op.headers);
        pedidosSb.push(`${op.method || 'GET'} ${u.replace(URL_SB, '')} ${h.get('authorization') ? 'com-sessao' : 'sem-sessao'}`);
        if (u === `${URL_SB}/auth/v1/.well-known/jwks.json`) return new Response(JSON.stringify(JWKS));
        if (u.startsWith(`${URL_SB}/rest/v1/perfis`)) {
            assert.equal(h.get('apikey'), 'publicavel');
            return new Response(JSON.stringify([{ email: 'tester@exemplo.invalid', sistema: 'linux', estado, canais, criado }]));
        }
        if (u === `${URL_SB}/rest/v1/rpc/apagar_a_minha_conta`) return new Response(null, { status: 204 });
        return new Response('não', { status: 404 });
    });
    const env = {
        SUPABASE_URL: URL_SB, SUPABASE_PUBLICAVEL: 'publicavel',
        TESTERS: {
            prepare: (/** @type {string} */ sql) => ({ bind: (/** @type {any[]} */ ...a) => ({ run: async () => { d1.push({ sql, a }); return { meta: { changes: 1 } }; } }) })
        },
        RELEASES: { get: async () => null, head: async () => null },
        ASSETS: { fetch: async () => new Response('site') }
    };
    return { env, d1, pedidosSb, repor: () => { globalThis.fetch = original; } };
}
async function pedir(/** @type {string} */ caminho, /** @type {string} */ metodo, /** @type {string | null} */ token, m = mundo()) {
    const { default: w } = await carregar();
    try {
        const r = await w.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, { method: metodo, headers: token ? { authorization: `Bearer ${token}` } : {} }), m.env, { waitUntil: () => {} });
        return { r, corpo: await r.json().catch(() => null), ...m };
    } finally { m.repor(); }
}


// R526 (item 12): o painel do dono (/dev) e os relatos.
// - `GET /api/dev/diagnosticos`: só o dono (papel admin na app_metadata e segundo fator, aal2) lista os diagnósticos guardados (código, tester, data, tamanho).
// - `POST /api/dev/revogar` { email }: só o dono; tira a chave da D1 (o perfil muda-o o próprio painel, pelas regras do Supabase).
// - `POST /api/relato` { id }: quem enviou um relato avisa o dono por email; o Worker lê o relato com a sessão da própria pessoa (RLS) e só
//   avisa se estiver enviado há menos de 15 minutos.
const DONO = { app_metadata: { papel: 'admin' }, aal: 'aal2' };
function mundoDoDono(extra = {}) {
    const m = mundo();
    /** @type {any[]} */ const emails = [];
    const fetchAntes = globalThis.fetch;
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url, /** @type {RequestInit} */ op = {}) => {
        if (String(url).startsWith(`${URL_SB}/rest/v1/relatos`)) return new Response(JSON.stringify(/** @type {any} */ (extra).relatos ?? []));
        return fetchAntes(url, op);
    });
    const repor = m.repor;
    m.repor = () => { globalThis.fetch = fetchAntes; repor(); };
    Object.assign(m.env, {
        DIAGNOSTICOS: { list: async () => ({ objects: [{ key: 'abcd2345.json', size: 1234, uploaded: new Date('2026-12-17T10:00:00Z'), customMetadata: { tester: 'tester@exemplo.invalid' } }], truncated: false }) },
        AVISO: { send: async (/** @type {any} */ e) => { emails.push(e); } }, AVISO_PARA: 'dono@exemplo.invalid'
    });
    return { ...m, emails };
}
async function pedirCom(/** @type {string} */ caminho, /** @type {string} */ metodo, /** @type {string | null} */ token, /** @type {any} */ m, corpo = /** @type {any} */ (null)) {
    const { default: w } = await carregar();
    try {
        /** @type {Promise<any>[]} */ const esperas = [];
        const r = await w.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, { method: metodo, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) }), m.env, { waitUntil: (/** @type {Promise<any>} */ p) => { esperas.push(p); } });
        await Promise.all(esperas);
        return { r, corpo: await r.json().catch(() => null), ...m };
    } finally { m.repor(); }
}

test('526: os diagnósticos só para o dono, com o segundo fator', async () => {
    const ok = await pedirCom('/api/dev/diagnosticos', 'GET', jwt(DONO), mundoDoDono());
    assert.equal(ok.r.status, 200);
    assert.equal(ok.r.headers.get('cache-control'), 'no-store');
    assert.deepEqual(ok.corpo.diagnosticos, [{ codigo: 'abcd2345', tester: 'tester@exemplo.invalid', recebido: '2026-12-17T10:00:00.000Z', bytes: 1234 }]);
    assert.equal((await pedirCom('/api/dev/diagnosticos', 'GET', jwt({ app_metadata: { papel: 'admin' }, aal: 'aal1' }), mundoDoDono())).r.status, 403, 'sem o segundo fator');
    assert.equal((await pedirCom('/api/dev/diagnosticos', 'GET', jwt({ aal: 'aal2', user_metadata: { papel: 'admin' } }), mundoDoDono())).r.status, 403, 'a user_metadata não conta');
    assert.equal((await pedirCom('/api/dev/diagnosticos', 'GET', null, mundoDoDono())).r.status, 401);
});

test('526: revogar tira a chave da D1 e desliga os computadores (R530), só para o dono, e recusa um email mal escrito', async () => {
    const ok = await pedirCom('/api/dev/revogar', 'POST', jwt(DONO), mundoDoDono(), { email: 'Tester@Exemplo.invalid' });
    assert.equal(ok.r.status, 200);
    assert.equal(ok.d1.length, 2);
    assert.match(ok.d1[0].sql, /^UPDATE testers SET estado = 'revogado', chave_sha256 = NULL WHERE email = \?1$/);
    assert.deepEqual(ok.d1[0].a, ['tester@exemplo.invalid']);
    assert.match(ok.d1[1].sql, /^DELETE FROM dispositivos WHERE email = \?1 OR conta = \?2$/);
    assert.deepEqual(ok.d1[1].a, ['tester@exemplo.invalid', null]);
    assert.equal((await pedirCom('/api/dev/revogar', 'POST', jwt(), mundoDoDono(), { email: 'a@b.pt' })).r.status, 403);
    assert.equal((await pedirCom('/api/dev/revogar', 'POST', jwt(DONO), mundoDoDono(), { email: 'nao é email' })).r.status, 400);
});

test('526: o aviso de um relato enviado vai ao dono com o título e o texto; um rascunho ou um relato antigo não avisa', async () => {
    const ID_R = '11111111-2222-3333-4444-555555555555';
    const agora = new Date().toISOString();
    const ok = await pedirCom('/api/relato', 'POST', jwt(), mundoDoDono({ relatos: [{ titulo: 'Erro no iA', texto: 'Ao escolher as UCs...', estado: 'enviado', enviado: agora }] }), { id: ID_R });
    assert.equal(ok.r.status, 200);
    assert.equal(ok.emails.length, 1);
    assert.equal(ok.emails[0].subject, 'Relato novo: Erro no iA (tester@exemplo.invalid)');
    assert.match(ok.emails[0].text, /Ao escolher as UCs/);
    const rascunho = await pedirCom('/api/relato', 'POST', jwt(), mundoDoDono({ relatos: [{ titulo: 'x', texto: 'y', estado: 'rascunho', enviado: null }] }), { id: ID_R });
    assert.equal(rascunho.emails.length, 0);
    const antigo = await pedirCom('/api/relato', 'POST', jwt(), mundoDoDono({ relatos: [{ titulo: 'x', texto: 'y', estado: 'enviado', enviado: '2026-01-01T00:00:00Z' }] }), { id: ID_R });
    assert.equal(antigo.emails.length, 0);
    assert.equal((await pedirCom('/api/relato', 'POST', jwt(), mundoDoDono(), { id: 'x' })).r.status, 400);
});
