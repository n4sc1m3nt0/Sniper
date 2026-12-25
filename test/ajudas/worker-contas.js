// Os ajudantes dos testes do Worker das contas (R530, R531): o Worker verdadeiro, a D1 em SQLite com as migrações do site, um
// Supabase falso (o JWKS e o perfil) e um R2 com um zip em cada canal. Nenhum pedido sai para a rede.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { d1 } = require('./d1.js');

const carregar = () => import(path.join(__dirname, '..', '..', 'site', 'worker.mjs'));
const URL_SB = 'https://projeto.supabase.invalid';
const ID = '6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f';
const EMAIL = 'tester@exemplo.invalid';
const b64 = (/** @type {Buffer|string} */ b) => Buffer.from(b).toString('base64url');
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t).digest('hex');
const par = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const JWKS = { keys: [{ ...par.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'ES256', use: 'sig' }] };

function jwt(/** @type {Record<string, any>} */ extra = {}) {
    const agora = Math.floor(Date.now() / 1000);
    const cabeca = b64(JSON.stringify({ alg: 'ES256', kid: 'k1', typ: 'JWT' }));
    const corpo = b64(JSON.stringify({ sub: ID, email: EMAIL, role: 'authenticated', aud: 'authenticated', iss: `${URL_SB}/auth/v1`, exp: agora + 600, iat: agora, amr: [{ method: 'passkey' }], ...extra }));
    return `${cabeca}.${corpo}.${b64(crypto.sign('sha256', Buffer.from(`${cabeca}.${corpo}`), { key: par.privateKey, dsaEncoding: 'ieee-p1363' }))}`;
}

/** Um mundo com a D1 verdadeira, um Supabase falso (o perfil é `perfil`) e um R2 com um zip em cada canal. */
function mundo(/** @type {{ estado?: string, canais?: string[], pedido?: string, nome?: string, fatores?: { status: string }[] | null }} */ perfil = {}) {
    const base = d1();
    const original = globalThis.fetch;
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
        const u = String(url);
        if (u === `${URL_SB}/auth/v1/.well-known/jwks.json`) return new Response(JSON.stringify(JWKS));
        if (u.startsWith(`${URL_SB}/rest/v1/perfis`)) return new Response(JSON.stringify([{ email: EMAIL, sistema: 'mac', estado: perfil.estado ?? 'aprovado', canais: perfil.canais ?? ['beta'], criado: '2026-12-01T10:00:00Z', nome: perfil.nome ?? 'Tester', pedido: perfil.pedido ?? null }]));
        if (u === `${URL_SB}/auth/v1/user` && perfil.fatores !== null) return new Response(JSON.stringify({ id: ID, factors: perfil.fatores ?? [] })); // R543
        if (u === `${URL_SB}/rest/v1/rpc/apagar_a_minha_conta`) return new Response(null, { status: 204 });
        return new Response('não', { status: 404 });
    });
    /** @type {string[]} */ const guardados = [];
    const env = {
        SUPABASE_URL: URL_SB, SUPABASE_PUBLICAVEL: 'publicavel', TESTERS: base,
        RELEASES: {
            get: async (/** @type {string} */ k) => (/^(beta|nightly)\/sniper-v/.test(k) ? { body: 'zip', httpEtag: '"e"', writeHttpMetadata: () => {} } : null),
            head: async () => null
        },
        DIAGNOSTICOS: { put: async (/** @type {string} */ k) => { guardados.push(k); } },
        ASSETS: { fetch: async () => new Response('site') }
    };
    return { env, db: base.db, guardados, repor: () => { globalThis.fetch = original; } };
}

/** Faz um pedido ao Worker num mundo; devolve a resposta e o corpo em JSON (ou texto). */
async function pedir(/** @type {ReturnType<typeof mundo>} */ m, /** @type {string} */ metodo, /** @type {string} */ caminho, { token = /** @type {string|null} */ (null), corpo = /** @type {any} */ (undefined) } = {}) {
    const { default: w } = await carregar();
    const headers = /** @type {Record<string,string>} */ ({});
    if (token) headers.authorization = `Bearer ${token}`;
    if (corpo !== undefined) headers['content-type'] = 'application/json';
    const r = await w.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, { method: metodo, headers, ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}) }), m.env, { waitUntil: () => {} });
    const texto = await r.text();
    let json = /** @type {any} */ (null);
    try { json = JSON.parse(texto); } catch { /* texto */ }
    return { r, corpo: json, texto };
}

/** Um computador ligado de ponta a ponta: pedido, confirmação com sessão e troca pelo token. */
async function ligar(/** @type {ReturnType<typeof mundo>} */ m, nome = 'MacBook do tester') {
    const p = await pedir(m, 'POST', '/api/ligar/pedido', { corpo: { nome } });
    assert.equal(p.r.status, 201, p.texto);
    const c = await pedir(m, 'POST', '/api/ligar/confirmar', { token: jwt(), corpo: { codigo: p.corpo.codigo } });
    assert.equal(c.r.status, 200, c.texto);
    const t = await pedir(m, 'POST', '/api/ligar/token', { corpo: { pedido: p.corpo.pedido } });
    assert.equal(t.r.status, 201, t.texto);
    return { ...t.corpo, codigo: p.corpo.codigo };
}


module.exports = { carregar, URL_SB, ID, EMAIL, sha, jwt, mundo, pedir, ligar };
