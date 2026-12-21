const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { d1 } = require('./ajudas/d1.js');

// R530 (o dono: «Temos que rever todo o sistema de acesso às betas», «Avança com tudo»): cada computador liga-se à conta do tester.
// 1. O terminal pede uma ligação (`POST /api/ligar/pedido`) e recebe um código curto para mostrar e um segredo só dele.
// 2. A pessoa, com sessão no site, vê e confirma o código (`/api/ligar/ver`, `/api/ligar/confirmar`); o perfil tem de estar aprovado.
// 3. O terminal troca o segredo pela ligação deste computador (`POST /api/ligar/token`), uma só vez.
// A ligação abre os zips dos canais do perfil; a conta lista e desliga os seus computadores; o dono, ao revogar, desliga-os todos.
// As chaves antigas trocam-se por uma ligação (`POST /api/ligar/trocar`) e deixam de valer. A D1 é um SQLite verdadeiro com as
// migrações do site; o Supabase é falso.
const carregar = () => import(path.join(__dirname, '..', 'site', 'worker.mjs'));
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
function mundo(/** @type {{ estado?: string, canais?: string[] }} */ perfil = {}) {
    const base = d1();
    const original = globalThis.fetch;
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
        const u = String(url);
        if (u === `${URL_SB}/auth/v1/.well-known/jwks.json`) return new Response(JSON.stringify(JWKS));
        if (u.startsWith(`${URL_SB}/rest/v1/perfis`)) return new Response(JSON.stringify([{ email: EMAIL, sistema: 'mac', estado: perfil.estado ?? 'aprovado', canais: perfil.canais ?? ['beta'], criado: '2026-12-01T10:00:00Z' }]));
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

test('530: o pedido dá um código curto e um segredo; na D1 fica só o sha256 do segredo', async () => {
    const m = mundo();
    try {
        const { r, corpo } = await pedir(m, 'POST', '/api/ligar/pedido', { corpo: { nome: 'MacBook\u0007 do tester' } });
        assert.equal(r.status, 201);
        assert.equal(r.headers.get('cache-control'), 'no-store');
        assert.match(corpo.codigo, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
        assert.match(corpo.pedido, /^[A-Za-z0-9_-]{43}$/);
        assert.equal(corpo.url, `https://rodrigonascimento.dev/ligar?codigo=${corpo.codigo}`);
        assert.equal(corpo.intervalo, 3);
        assert.equal(corpo.expira, 600);
        const linhas = m.db.prepare('SELECT * FROM ligacoes').all();
        assert.equal(linhas.length, 1);
        assert.equal(linhas[0].pedido_sha256, sha(corpo.pedido));
        assert.equal(linhas[0].nome, 'MacBook do tester', 'os caracteres de controlo saem do nome');
        assert.ok(!JSON.stringify(linhas).includes(corpo.pedido), 'o segredo em claro nunca vai para a D1');
    } finally { m.repor(); }
});

test('530: sem confirmação, o token ainda não sai; um segredo desconhecido dá 404', async () => {
    const m = mundo();
    try {
        const p = await pedir(m, 'POST', '/api/ligar/pedido', { corpo: { nome: 'x' } });
        const t = await pedir(m, 'POST', '/api/ligar/token', { corpo: { pedido: p.corpo.pedido } });
        assert.equal(t.r.status, 202);
        assert.equal(t.corpo.estado, 'pendente');
        assert.equal((await pedir(m, 'POST', '/api/ligar/token', { corpo: { pedido: 'A'.repeat(43) } })).r.status, 404);
    } finally { m.repor(); }
});

test('530: ver e confirmar pedem uma sessão, um perfil aprovado e, com palavra-passe, o segundo fator', async () => {
    const m = mundo();
    try {
        const p = await pedir(m, 'POST', '/api/ligar/pedido', { corpo: { nome: 'Linux do tester' } });
        const codigo = p.corpo.codigo;
        assert.equal((await pedir(m, 'POST', '/api/ligar/confirmar', { corpo: { codigo } })).r.status, 401);
        const ver = await pedir(m, 'POST', '/api/ligar/ver', { token: jwt(), corpo: { codigo: codigo.toLowerCase().replace('-', ' ') } });
        assert.equal(ver.r.status, 200, 'o código escrito em minúsculas e com um espaço também serve');
        assert.equal(ver.corpo.nome, 'Linux do tester');
        const semFator = await pedir(m, 'POST', '/api/ligar/confirmar', { token: jwt({ amr: [{ method: 'password' }], aal: 'aal1' }), corpo: { codigo } });
        assert.equal(semFator.r.status, 403);
        assert.equal((await pedir(m, 'POST', '/api/ligar/token', { corpo: { pedido: p.corpo.pedido } })).r.status, 202, 'continua por confirmar');
    } finally { m.repor(); }
    const pendente = mundo({ estado: 'pendente' });
    try {
        const p = await pedir(pendente, 'POST', '/api/ligar/pedido', { corpo: { nome: 'x' } });
        const c = await pedir(pendente, 'POST', '/api/ligar/confirmar', { token: jwt(), corpo: { codigo: p.corpo.codigo } });
        assert.equal(c.r.status, 403);
        assert.match(c.corpo.erro, /aprovad/);
    } finally { pendente.repor(); }
});

test('530: confirmado, o token sai uma só vez; na D1 fica o computador com o sha256, o email e os canais', async () => {
    const m = mundo({ canais: ['beta', 'nightly'] });
    try {
        const { token, canais, codigo } = await ligar(m);
        assert.match(token, /^[A-Za-z0-9_-]{43}$/);
        assert.deepEqual(canais, ['beta', 'nightly']);
        const [d] = m.db.prepare('SELECT * FROM dispositivos').all();
        assert.equal(d.token_sha256, sha(token));
        assert.equal(d.email, EMAIL);
        assert.equal(d.nome, 'MacBook do tester');
        assert.equal(d.canais, 'beta,nightly');
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM ligacoes').get().n, 0, 'o pedido apaga-se ao dar o token');
        assert.equal((await pedir(m, 'POST', '/api/ligar/confirmar', { token: jwt(), corpo: { codigo } })).r.status, 404, 'um código só serve uma vez');
    } finally { m.repor(); }
});

test('530: um pedido com mais de 10 minutos já não se confirma nem dá token', async () => {
    const m = mundo();
    try {
        const p = await pedir(m, 'POST', '/api/ligar/pedido', { corpo: { nome: 'x' } });
        m.db.prepare('UPDATE ligacoes SET criado = ?').run(new Date(Date.now() - 11 * 60_000).toISOString());
        assert.equal((await pedir(m, 'POST', '/api/ligar/confirmar', { token: jwt(), corpo: { codigo: p.corpo.codigo } })).r.status, 404);
        assert.equal((await pedir(m, 'POST', '/api/ligar/token', { corpo: { pedido: p.corpo.pedido } })).r.status, 404);
    } finally { m.repor(); }
});

test('530: a ligação abre os zips dos canais da conta e regista o último uso; sem ela, ou noutro canal, não', async () => {
    const m = mundo();
    try {
        const { token } = await ligar(m);
        const zip = '/beta/sniper-v2.1.0-beta.530.zip';
        const ok = await pedir(m, 'GET', zip, { token });
        assert.equal(ok.r.status, 200);
        assert.equal(ok.r.headers.get('cache-control'), 'private, no-store');
        assert.ok(m.db.prepare('SELECT usado FROM dispositivos').get().usado, 'o último uso fica registado');
        assert.equal((await pedir(m, 'GET', '/nightly/sniper-v2.1.0-beta.530.nightly.202612210317.zip', { token })).r.status, 403, 'o nightly não está nos canais');
        assert.equal((await pedir(m, 'GET', zip)).r.status, 401);
        assert.equal((await pedir(m, 'GET', zip, { token: 'B'.repeat(43) })).r.status, 403);
    } finally { m.repor(); }
});

test('530: a conta lista os seus computadores e desliga um sem tocar nos outros', async () => {
    const m = mundo();
    try {
        const a = await ligar(m, 'MacBook');
        const b = await ligar(m, 'Linux');
        m.db.prepare("INSERT INTO dispositivos (id, email, nome, canais, token_sha256, criado) VALUES ('alheio', 'outro@exemplo.invalid', 'Alheio', 'beta', 'x', '2026-12-01')").run();
        const lista = await pedir(m, 'GET', '/api/conta/dispositivos', { token: jwt() });
        assert.equal(lista.r.status, 200);
        assert.deepEqual(lista.corpo.dispositivos.map((/** @type {any} */ d) => d.nome).sort(), ['Linux', 'MacBook']);
        assert.ok(!JSON.stringify(lista.corpo).includes('token'), 'a lista nunca leva a impressão digital da ligação');
        const id = lista.corpo.dispositivos.find((/** @type {any} */ d) => d.nome === 'MacBook').id;
        assert.equal((await pedir(m, 'DELETE', `/api/conta/dispositivos?id=${id}`, { token: jwt() })).r.status, 200);
        assert.equal((await pedir(m, 'DELETE', '/api/conta/dispositivos?id=alheio', { token: jwt() })).r.status, 404, 'o de outra conta não se toca');
        assert.equal((await pedir(m, 'GET', '/beta/sniper-v2.1.0-beta.530.zip', { token: a.token })).r.status, 403, 'o desligado deixa de abrir');
        assert.equal((await pedir(m, 'GET', '/beta/sniper-v2.1.0-beta.530.zip', { token: b.token })).r.status, 200, 'o outro continua');
        assert.equal((await pedir(m, 'GET', '/api/conta/dispositivos')).r.status, 401);
    } finally { m.repor(); }
});

test('530: uma chave antiga troca-se por uma ligação deste computador e deixa de valer', async () => {
    const m = mundo();
    try {
        const chave = 'ChaveAntiga_0123456789abcdefABCDEF';
        m.db.prepare("INSERT INTO testers (email, sistema, estado, canais, chave_sha256, criado, aprovado) VALUES (?, 'mac', 'aprovado', 'beta', ?, '2026-12-01', '2026-12-01')").run(EMAIL, sha(chave));
        const zip = '/beta/sniper-v2.1.0-beta.530.zip';
        assert.equal((await pedir(m, 'GET', zip, { token: chave })).r.status, 200, 'durante a transição, a chave antiga ainda abre');
        const t = await pedir(m, 'POST', '/api/ligar/trocar', { token: chave, corpo: { nome: 'MacBook antigo' } });
        assert.equal(t.r.status, 201, t.texto);
        assert.deepEqual(t.corpo.canais, ['beta']);
        assert.equal((await pedir(m, 'GET', zip, { token: chave })).r.status, 403, 'a chave antiga deixou de valer');
        assert.equal((await pedir(m, 'GET', zip, { token: t.corpo.token })).r.status, 200);
        assert.equal(m.db.prepare('SELECT email, nome FROM dispositivos').get().nome, 'MacBook antigo');
        assert.equal((await pedir(m, 'POST', '/api/ligar/trocar', { token: chave, corpo: { nome: 'x' } })).r.status, 403, 'só se troca uma vez');
    } finally { m.repor(); }
});

test('530: o dono, ao revogar um tester, desliga-lhe todos os computadores; apagar a conta também', async () => {
    const dono = jwt({ app_metadata: { papel: 'admin' }, aal: 'aal2' });
    const m = mundo();
    try {
        const { token } = await ligar(m);
        const r = await pedir(m, 'POST', '/api/dev/revogar', { token: dono, corpo: { email: EMAIL } });
        assert.equal(r.r.status, 200);
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM dispositivos').get().n, 0);
        assert.equal((await pedir(m, 'GET', '/beta/sniper-v2.1.0-beta.530.zip', { token })).r.status, 403);
    } finally { m.repor(); }
    const outro = mundo();
    try {
        await ligar(outro);
        assert.equal((await pedir(outro, 'DELETE', '/api/conta', { token: jwt() })).r.status, 200);
        assert.equal(outro.db.prepare('SELECT count(*) AS n FROM dispositivos').get().n, 0);
    } finally { outro.repor(); }
});

test('530: o diagnóstico aceita a ligação de um computador', async () => {
    const m = mundo();
    try {
        const { token } = await ligar(m);
        const r = await pedir(m, 'POST', '/api/diagnostico', { token, corpo: { versao: '2.1.0-beta.530' } });
        assert.equal(r.r.status, 201, r.texto);
        assert.equal(m.guardados.length, 1);
    } finally { m.repor(); }
});

test('530: o portal já não gera chaves', async () => {
    const m = mundo();
    try {
        const r = await pedir(m, 'POST', '/api/conta/chave', { token: jwt() });
        assert.notEqual(r.r.status, 201);
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM testers').get().n, 0);
    } finally { m.repor(); }
});

test('530: /ligar manda para a conta com o código; sem código, para a caixa vazia; e passa pelo Worker', async () => {
    const m = mundo();
    try {
        const com = await pedir(m, 'GET', '/ligar?codigo=abcd-efgh');
        assert.equal(com.r.status, 302);
        assert.equal(com.r.headers.get('location'), '/conta?ligar=ABCD-EFGH#ligar');
        const sem = await pedir(m, 'GET', '/ligar');
        assert.equal(sem.r.headers.get('location'), '/conta?ligar=#ligar');
        const lixo = await pedir(m, 'GET', '/ligar?codigo=%3Cscript%3E');
        assert.equal(lixo.r.headers.get('location'), '/conta?ligar=#ligar', 'um código mal escrito não passa para a conta');
    } finally { m.repor(); }
    const w = JSON.parse(require('node:fs').readFileSync(path.join(__dirname, '..', 'site', 'wrangler.json'), 'utf8'));
    assert.ok(w.assets.run_worker_first.includes('/ligar'));
});

test('530: o email de boas-vindas (no /dev) dá o comando sem chave, o código para ligar e o guia; com as nightlies, o canal', async () => {
    const { emailDeBoasVindas } = await import(path.join(__dirname, '..', 'site', 'boas-vindas.mjs'));
    for (const nightly of [false, true]) {
        const u = new URL(emailDeBoasVindas('a@exemplo.invalid', nightly ? ['beta', 'nightly'] : ['beta']));
        assert.equal(u.protocol, 'mailto:');
        assert.equal(decodeURIComponent(u.pathname), 'a@exemplo.invalid');
        const corpo = u.searchParams.get('body') || '';
        assert.match(u.searchParams.get('subject') || '', /beta/);
        assert.ok(corpo.includes(`curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash${nightly ? ' -s -- --canal nightly' : ''}\n`), corpo);
        assert.match(corpo, /código/);
        assert.match(corpo, /https:\/\/rodrigonascimento\.dev\/testers\/guia/);
        assert.match(corpo, /sniper enviar-diagnostico/);
        assert.doesNotMatch(corpo, /--chave/);
    }
});

// O ensaio de ponta a ponta: o cliente verdadeiro (scripts/ligar.js) a falar com o Worker verdadeiro e a D1 (SQLite), sem rede. A
// «pessoa» confirma o código no site enquanto o terminal espera; depois o zip descarrega-se com a ligação guardada no computador.
test('530 (ensaio): o terminal pede, a pessoa confirma no site, o computador fica ligado e descarrega; a chave antiga troca-se', async () => {
    const fs = require('node:fs');
    const os = require('node:os');
    const L = require('../scripts/ligar.js');
    const { default: w } = await carregar();
    const m = mundo();
    try {
        const pedirAoWorker = async (/** @type {string} */ url, /** @type {any} */ op = {}) => {
            const r = await w.fetch(new Request(url, {
                method: op.metodo || 'GET',
                headers: { ...(op.cabecalhos || {}), ...(op.corpo === undefined ? {} : { 'content-type': 'application/json' }) },
                ...(op.corpo === undefined ? {} : { body: JSON.stringify(op.corpo) })
            }), m.env, { waitUntil: () => {} });
            return { status: r.status, corpo: await r.json().catch(() => ({})) };
        };
        const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r530e-'));
        /** @type {string[]} */ const saida = [];
        let codigo = '';
        let esperas = 0;
        const r = await L.ligarComputador({
            base: 'https://rodrigonascimento.dev', casa, canal: 'beta', nome: 'MacBook do ensaio', pedir: pedirAoWorker,
            abrir: url => { codigo = String(new URL(url).searchParams.get('codigo')); },
            escrever: t => saida.push(t),
            esperar: async () => { // na segunda espera, a pessoa já confirmou o código na conta
                if (++esperas === 2) assert.equal((await pedir(m, 'POST', '/api/ligar/confirmar', { token: jwt(), corpo: { codigo } })).r.status, 200);
            }
        });
        assert.equal(r.canal, 'beta');
        assert.equal(esperas, 2);
        const acesso = /** @type {any} */ (L.lerAcesso(casa));
        assert.ok(acesso.token, 'o computador guardou a ligação');
        assert.ok(!saida.join('\n').includes(acesso.token));
        assert.equal((await pedir(m, 'GET', '/beta/sniper-v2.1.0-beta.530.zip', { token: acesso.token })).r.status, 200);
        const lista = await pedir(m, 'GET', '/api/conta/dispositivos', { token: jwt() });
        assert.deepEqual(lista.corpo.dispositivos.map((/** @type {any} */ d) => d.nome), ['MacBook do ensaio']);
        assert.ok(lista.corpo.dispositivos[0].usado, 'a lista mostra o último uso');

        // a chave antiga de outro computador troca-se pela ligação dele
        const chave = 'ChaveAntiga_0123456789abcdefABCDEF';
        m.db.prepare("INSERT INTO testers (email, sistema, estado, canais, chave_sha256, criado, aprovado) VALUES (?, 'linux', 'aprovado', 'beta', ?, '2026-12-01', '2026-12-01')").run(EMAIL, sha(chave));
        const outraCasa = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r530e-'));
        fs.mkdirSync(path.join(outraCasa, '.config', 'sniper'), { recursive: true });
        fs.writeFileSync(L.caminhoDoAcesso(outraCasa), JSON.stringify({ canal: 'beta', chave }), { mode: 0o600 });
        const novo = await L.trocarChaveAntiga({ base: 'https://rodrigonascimento.dev', casa: outraCasa, acesso: /** @type {any} */ (L.lerAcesso(outraCasa)), nome: 'Linux antigo', pedir: pedirAoWorker });
        assert.equal((await pedir(m, 'GET', '/beta/sniper-v2.1.0-beta.530.zip', { token: novo.token })).r.status, 200);
        assert.equal((await pedir(m, 'GET', '/beta/sniper-v2.1.0-beta.530.zip', { token: chave })).r.status, 403);

        // desligado na conta, o computador deixa de descarregar
        const id = (await pedir(m, 'GET', '/api/conta/dispositivos', { token: jwt() })).corpo.dispositivos.find((/** @type {any} */ d) => d.nome === 'MacBook do ensaio').id;
        await pedir(m, 'DELETE', `/api/conta/dispositivos?id=${id}`, { token: jwt() });
        assert.equal((await pedir(m, 'GET', '/beta/sniper-v2.1.0-beta.530.zip', { token: acesso.token })).r.status, 403);
    } finally { m.repor(); }
});
