const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { d1: d1Verdadeira } = require('./ajudas/d1.js');

// R521 (D431): o portal dos testers fala com o Worker com a sessão do Supabase: apaga a conta (`DELETE /api/conta`) e, desde a R530,
// confirma a ligação de um computador (`POST /api/ligar/confirmar`; até à R529 era a chave de download, `POST /api/conta/chave`).
// O Worker só aceita uma sessão do Supabase verdadeira: um JWT assinado pelas chaves públicas do projeto (JWKS), dentro da validade, do emissor certo e para utilizadores com sessão. Um computador só se liga a um perfil aprovado. Aqui o
// Supabase é falso, a D1 é um SQLite verdadeiro (test/ajudas/d1.js), e a chave de assinatura é gerada no próprio teste.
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
        if (u === `${URL_SB}/auth/v1/user`) return new Response(JSON.stringify({ id: ID, factors: [] })); // R543: os segundos fatores
        if (u === `${URL_SB}/rest/v1/rpc/apagar_a_minha_conta`) return new Response(null, { status: 204 });
        return new Response('não', { status: 404 });
    });
    const env = {
        SUPABASE_URL: URL_SB, SUPABASE_PUBLICAVEL: 'publicavel',
        TESTERS: d1Verdadeira({ registo: d1 }),
        RELEASES: { get: async () => null, head: async () => null },
        ASSETS: { fetch: async () => new Response('site') }
    };
    return { env, d1, pedidosSb, repor: () => { globalThis.fetch = original; } };
}
async function pedir(/** @type {string} */ caminho, /** @type {string} */ metodo, /** @type {string | null} */ token, m = mundo(), /** @type {any} */ corpo = undefined) {
    const { default: w } = await carregar();
    try {
        const r = await w.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, { method: metodo, headers: token ? { authorization: `Bearer ${token}` } : {}, ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}) }), m.env, { waitUntil: () => {} });
        return { r, corpo: await r.json().catch(() => null), ...m };
    } finally { m.repor(); }
}

/** Um mundo com um pedido de ligação à espera do código ABCD-EFGH (R530). */
function comPedido(/** @type {Parameters<typeof mundo>[0]} */ op = {}) {
    const m = mundo(op);
    m.env.TESTERS.db.prepare("INSERT INTO ligacoes (pedido_sha256, codigo, nome, criado) VALUES ('p', 'ABCD-EFGH', 'MacBook', ?)").run(new Date().toISOString());
    return m;
}
const CONFIRMAR = '/api/ligar/confirmar';
const CODIGO = { codigo: 'ABCD-EFGH' };

test('521 (R530): um tester aprovado confirma a ligação; a D1 guarda o email e os canais do perfil', async () => {
    const { r, d1 } = await pedir(CONFIRMAR, 'POST', jwt(), comPedido({ canais: ['beta', 'nightly'] }), CODIGO);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(d1.length, 1);
    assert.match(d1[0].sql, /^UPDATE ligacoes SET estado = 'confirmada'/);
    assert.ok(d1[0].a.includes('tester@exemplo.invalid') && d1[0].a.includes('beta,nightly'));
});

test('521: o portal já não gera chaves de download (R530)', async () => {
    const { r, d1 } = await pedir('/api/conta/chave', 'POST', jwt());
    assert.notEqual(r.status, 201);
    assert.deepEqual(d1, []);
});

test('521: o perfil lê-se com a sessão da própria pessoa (as regras do Supabase decidem o que vê)', async () => {
    const { pedidosSb } = await pedir(CONFIRMAR, 'POST', jwt(), comPedido(), CODIGO);
    assert.ok(pedidosSb.some(p => /^GET \/rest\/v1\/perfis\?.*id=eq\.6f1c2b8e[^ ]* com-sessao$/.test(p)), pedidosSb.join('\n'));
});

test('521: sem aprovação não se liga nenhum computador', async () => {
    for (const estado of ['pendente', 'revogado']) {
        const { r, d1 } = await pedir(CONFIRMAR, 'POST', jwt(), comPedido({ estado }), CODIGO);
        assert.equal(r.status, 403, estado);
        assert.deepEqual(d1, []);
    }
});

test('521: um JWT falso, expirado, de outro emissor, sem assinatura ou de quem não tem sessão é recusado', async () => {
    const casos = {
        'sem token': null,
        'lixo': 'nao.e.jwt',
        'assinado por outra chave': jwt({}, { chave: outro.privateKey }),
        'kid desconhecido': jwt({}, { kid: 'k9' }),
        'alg none': jwt({}, { alg: 'none' }),
        'expirado': jwt({ exp: Math.floor(Date.now() / 1000) - 5 }),
        'outro emissor': jwt({ iss: 'https://outro.supabase.invalid/auth/v1' }),
        'anónimo': jwt({ role: 'anon' }),
        'outra audiência': jwt({ aud: 'outra' }),
        'corpo trocado': (() => { const [c, , s] = jwt().split('.'); return `${c}.${b64(JSON.stringify({ sub: ID, role: 'authenticated', aud: 'authenticated', iss: `${URL_SB}/auth/v1`, exp: 9e9 }))}.${s}`; })()
    };
    for (const [caso, token] of Object.entries(casos)) {
        const { r, d1 } = await pedir(CONFIRMAR, 'POST', token, comPedido(), CODIGO);
        assert.equal(r.status, 401, caso);
        assert.deepEqual(d1, [], caso);
    }
});

test('521: apagar a conta tira primeiro a chave e os computadores da D1 e depois apaga a conta no Supabase, com a sessão da pessoa', async () => {
    const { r, d1, pedidosSb } = await pedir('/api/conta', 'DELETE', jwt());
    assert.equal(r.status, 200);
    assert.match(d1[0].sql, /DELETE FROM testers WHERE email = \?1/);
    assert.deepEqual(d1[0].a, ['tester@exemplo.invalid']);
    assert.match(d1[1].sql, /DELETE FROM dispositivos WHERE email = \?1/);
    assert.ok(pedidosSb.includes('POST /rest/v1/rpc/apagar_a_minha_conta com-sessao'));
    assert.equal((await pedir('/api/conta', 'DELETE', jwt({}, { chave: outro.privateKey }))).r.status, 401);
});

test('521: quem entrou com palavra-passe só liga um computador depois do segundo fator (aal2)', async () => {
    const amr = [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }];
    const sem = await pedir(CONFIRMAR, 'POST', jwt({ amr, aal: 'aal1' }), comPedido(), CODIGO);
    assert.equal(sem.r.status, 403);
    assert.match(sem.corpo.erro, /segundo fator/);
    assert.deepEqual(sem.d1, []);
    const com = await pedir(CONFIRMAR, 'POST', jwt({ amr: [...amr, { method: 'totp', timestamp: 1 }], aal: 'aal2' }), comPedido(), CODIGO);
    assert.equal(com.r.status, 200);
    const passkey = await pedir(CONFIRMAR, 'POST', jwt({ amr: [{ method: 'passkey', timestamp: 1 }], aal: 'aal1' }), comPedido(), CODIGO);
    assert.equal(passkey.r.status, 200, 'a passkey e o código por email não precisam do segundo fator');
});

test('521: uma conta nova avisa o dono uma vez, logo a seguir à inscrição; uma conta antiga não', async () => {
    const enviados = [];
    const comAviso = (/** @type {any} */ m) => {
        m.env.AVISO = { send: async (/** @type {any} */ e) => { enviados.push(e); } };
        m.env.AVISO_PARA = 'dono@exemplo.invalid';
        return m;
    };
    const esperas = [];
    const { default: w } = await carregar();
    for (const criado of [new Date().toISOString(), new Date(Date.now() - 3600_000).toISOString()]) {
        const m = comAviso(mundo({ estado: 'pendente', criado }));
        try {
            const r = await w.fetch(new Request('https://rodrigonascimento.dev/api/conta/inscrita', { method: 'POST', headers: { authorization: `Bearer ${jwt()}` } }), m.env, { waitUntil: (/** @type {Promise<any>} */ p) => esperas.push(p) });
            assert.equal(r.status, 200);
            await Promise.all(esperas);
        } finally { m.repor(); }
    }
    assert.equal(enviados.length, 1);
    assert.match(enviados[0].subject, /tester@exemplo\.invalid/);
    assert.equal(enviados[0].to, 'dono@exemplo.invalid');
    const m = comAviso(mundo());
    try {
        const r = await w.fetch(new Request('https://rodrigonascimento.dev/api/conta/inscrita', { method: 'POST' }), m.env, { waitUntil: () => {} });
        assert.equal(r.status, 401);
    } finally { m.repor(); }
});
