const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { mundo, pedir, jwt, carregar, ID, EMAIL } = require('./ajudas/worker-contas.js');

// R543 (D468, o dono: «Depois vamos fazer uma auditoria de segurança a ambos.»): o que a auditoria encontrou e corrigiu, no site e no sniper.
const RAIZ = path.join(__dirname, '..');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const modo = (/** @type {string} */ f) => fs.statSync(f).mode & 0o777;
const temporaria = (/** @type {import('node:test').TestContext} */ t) => {
    const p = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r543-'));
    t.after(() => fs.rmSync(p, { recursive: true, force: true }));
    return p;
};
/** Um limitador como o da Cloudflare: `limite` pedidos por chave. */
function limitador(/** @type {number} */ limite) {
    /** @type {Map<string, number>} */ const contas = new Map();
    return { contas, limit: async (/** @type {{ key: string }} */ { key }) => { const n = (contas.get(key) || 0) + 1; contas.set(key, n); return { success: n <= limite }; } };
}

test('543: a página Releases sai com os cabeçalhos de segurança do site', async () => {
    const { default: w } = await carregar();
    const seguranca = { 'content-security-policy': "default-src 'none'", 'strict-transport-security': 'max-age=31536000', 'referrer-policy': 'no-referrer' };
    const env = { RELEASES: { get: async () => null }, ASSETS: { fetch: async () => new Response('<!--releases:stable-->', { headers: { 'content-type': 'text/html', etag: '"x"', ...seguranca } }) } };
    for (const method of ['GET', 'HEAD']) {
        const r = await w.fetch(new Request('https://rodrigonascimento.dev/releases', { method }), /** @type {any} */ (env));
        for (const [n, v] of Object.entries(seguranca)) assert.equal(r.headers.get(n), v, `${method} ${n}`);
        assert.equal(r.headers.get('etag'), null, 'o etag da casca não serve para a página desenhada');
        assert.equal(r.headers.get('cache-control'), 'public, max-age=60');
    }
});

test('543: com as contas abertas, a inscrição antiga sem conta fecha: nada na D1 e nenhum email ao dono', async () => {
    const m = mundo();
    /** @type {any[]} */ const emails = [];
    const env = { ...m.env, AVISO: { send: async (/** @type {any} */ e) => { emails.push(e); } }, AVISO_PARA: 'dono@exemplo.invalid' };
    try {
        const { default: w } = await carregar();
        const r = await w.fetch(new Request('https://rodrigonascimento.dev/api/testers', { method: 'POST', body: new URLSearchParams({ email: 'novo@exemplo.invalid', sistema: 'mac', aceito: 'sim' }) }), /** @type {any} */ (env), { waitUntil: () => {} });
        assert.equal(r.status, 410);
        assert.match(await r.text(), /JavaScript/);
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM testers').get().n, 0);
        assert.equal(emails.length, 0);
    } finally { m.repor(); }
});

test('543: numa conta com segundo fator, apagar a conta e desligar um computador pedem-no', async () => {
    const m = mundo({ fatores: [{ status: 'verified' }] });
    try {
        m.db.prepare("INSERT INTO dispositivos (id, email, nome, canais, token_sha256, criado, conta) VALUES ('d1', ?, 'Mac', 'beta', 's', '2026-12-01', ?)").run(EMAIL, ID);
        const quantos = () => m.db.prepare('SELECT count(*) AS n FROM dispositivos').get().n;
        for (const caminho of ['/api/conta/dispositivos?id=d1', '/api/conta']) {
            const r = await pedir(m, 'DELETE', caminho, { token: jwt({ aal: 'aal1' }) });
            assert.equal(r.r.status, 403, caminho);
            assert.match(r.corpo.erro, /segundo fator/);
            assert.equal(quantos(), 1, 'nada se apagou');
        }
        assert.equal((await pedir(m, 'DELETE', '/api/conta/dispositivos?id=d1', { token: jwt({ aal: 'aal2' }) })).r.status, 200);
        assert.equal((await pedir(m, 'DELETE', '/api/conta', { token: jwt({ aal: 'aal2' }) })).r.status, 200);
    } finally { m.repor(); }
});

test('543: sem segundo fator, ou com um por confirmar, a pessoa continua a poder apagar a conta', async () => {
    for (const fatores of [[], [{ status: 'unverified' }]]) {
        const m = mundo({ fatores });
        try { assert.equal((await pedir(m, 'DELETE', '/api/conta', { token: jwt({ aal: 'aal1' }) })).r.status, 200); } finally { m.repor(); }
    }
});

test('543: se não se consegue saber se há segundo fator, nada se apaga', async () => {
    const m = mundo({ fatores: null });
    try {
        m.db.prepare("INSERT INTO dispositivos (id, email, nome, canais, token_sha256, criado, conta) VALUES ('d1', ?, 'Mac', 'beta', 's', '2026-12-01', ?)").run(EMAIL, ID);
        assert.equal((await pedir(m, 'DELETE', '/api/conta', { token: jwt({ aal: 'aal1' }) })).r.status, 502);
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM dispositivos').get().n, 1);
    } finally { m.repor(); }
});

test('543: a base de dados também recusa apagar a conta sem o segundo fator de quem o tem', () => {
    const pasta = path.join(RAIZ, 'supabase', 'migrations');
    const sql = fs.readdirSync(pasta).sort().map(f => fs.readFileSync(path.join(pasta, f), 'utf8')).filter(t => /function public\.apagar_a_minha_conta/.test(t)).at(-1) || '';
    assert.match(sql, /auth\.mfa_factors/);
    assert.match(sql, /status = 'verified'/);
    assert.match(sql, /aal2/);
    assert.match(sql, /security definer set search_path = ''/);
    assert.match(sql, /revoke all on function public\.apagar_a_minha_conta\(\) from public, anon/);
});

test('543: os pedidos de ligação têm um limite por endereço, e um endereço não gasta o dos outros', async () => {
    const m = mundo();
    const env = { ...m.env, LIMITE: limitador(2) };
    const { default: w } = await carregar();
    const pedido = async (/** @type {string} */ ip) => (await w.fetch(new Request('https://rodrigonascimento.dev/api/ligar/pedido', { method: 'POST', body: '{"nome":"Mac"}', headers: { 'cf-connecting-ip': ip } }), /** @type {any} */ (env), { waitUntil: () => {} })).status;
    try {
        assert.deepEqual([await pedido('192.0.2.1'), await pedido('192.0.2.1'), await pedido('192.0.2.1'), await pedido('192.0.2.2')], [201, 201, 429, 201]);
        assert.equal(m.db.prepare('SELECT count(*) AS n FROM ligacoes').get().n, 3);
    } finally { m.repor(); }
});

test('543: repetir o aviso do pedido de acesso não manda outro email ao dono', async () => {
    const m = mundo({ estado: 'pendente', pedido: new Date().toISOString() });
    /** @type {any[]} */ const emails = [];
    Object.assign(m.env, { LIMITE_AVISOS: limitador(1), AVISO: { send: async (/** @type {any} */ e) => { emails.push(e); } }, AVISO_PARA: 'dono@exemplo.invalid' });
    try {
        for (let i = 0; i < 3; i++) assert.equal((await pedir(m, 'POST', '/api/conta/inscrita', { token: jwt() })).r.status, 200);
        assert.equal(emails.length, 1);
    } finally { m.repor(); }
});

test('543: o wrangler.json liga os dois limites, cada um com o seu espaço', () => {
    const l = JSON.parse(ler('site/wrangler.json')).ratelimits;
    assert.deepEqual(l.map((/** @type {any} */ x) => x.name).sort(), ['LIMITE', 'LIMITE_AVISOS']);
    assert.equal(new Set(l.map((/** @type {any} */ x) => x.namespace_id)).size, 2);
    for (const x of l) { assert.match(x.namespace_id, /^\d+$/); assert.ok([10, 60].includes(x.simple.period)); }
});

test('543: a palavra-passe só se escreve no site da universidade ou num simulador desta máquina', async () => {
    const { destinoDeConfianca } = require('../src/login.js');
    for (const u of ['https://inforestudante.uc.pt', 'http://127.0.0.1:4000', 'http://localhost:3000/nonio', 'http://[::1]:80']) assert.equal(destinoDeConfianca(u), true, u);
    for (const u of ['http://inforestudante.uc.pt', 'https://inforestudante.uc.pt.exemplo.invalid', 'https://exemplo.invalid', 'https://uc.pt@exemplo.invalid', 'http://localhost.exemplo.invalid', 'file:///tmp/x', 'nada']) assert.equal(destinoDeConfianca(u), false, u);

    const antes = process.env.MOCK_BASE_URL;
    const caminho = require.resolve('../src/login.js');
    process.env.MOCK_BASE_URL = 'https://exemplo.invalid';
    delete require.cache[caminho];
    try {
        /** @type {string[]} */ const feito = [];
        const pagina = { goto: async () => { feito.push('goto'); }, getByRole: () => ({ fill: async () => { feito.push('fill'); }, click: async () => {} }), waitForURL: async () => {}, url: () => '' };
        await assert.rejects(require('../src/login.js').loginAutomatico(pagina, 'u', 'p'), /não é o site da universidade/);
        assert.deepEqual(feito, []);
    } finally {
        if (antes === undefined) delete process.env.MOCK_BASE_URL; else process.env.MOCK_BASE_URL = antes;
        delete require.cache[caminho];
    }
});

test('543: a configuração, a proposta, a cópia e as saídas só o dono as lê', t => {
    const p = temporaria(t);
    const { gravarProposta } = require('../src/configurar.js');
    const { caminhoSaida } = require('../src/saidas.js');
    fs.writeFileSync(path.join(p, 'config.proposto.json'), '{}', { mode: 0o644 });
    assert.equal(modo(gravarProposta({ unidadesCurriculares: [] }, p)), 0o600, 'também uma que já existia aberta');
    fs.mkdirSync(path.join(p, 'outputs'), { mode: 0o755 });
    caminhoSaida('x.md', p);
    assert.equal(modo(path.join(p, 'outputs')), 0o700);
    const fonte = ler('src/aplicarProposta.js');
    assert.match(fonte, /writeFileSync\(copia, textoAtual, \{ flag: 'wx', mode: 0o600 \}\)/);
    assert.match(fonte, /writeFileSync\(temporario, [^\n]+, \{ mode: 0o600 \}\)/);
});

test('543: fecharPermissoes fecha os ficheiros do dono de versões antigas, sem seguir ligações nem tocar no resto', t => {
    const p = temporaria(t);
    const { fecharPermissoes } = require('../scripts/dados-do-dono.js');
    const fora = path.join(p, 'fora.txt');
    for (const f of ['config.json', 'estado.json', 'README.md', 'fora.txt']) fs.writeFileSync(path.join(p, f), 'x', { mode: 0o644 });
    fs.mkdirSync(path.join(p, 'configs'), { mode: 0o755 });
    fs.writeFileSync(path.join(p, 'configs', '2s.json'), '{}', { mode: 0o644 });
    fs.symlinkSync(fora, path.join(p, 'configs', 'atalho'));
    fecharPermissoes(p);
    assert.equal(modo(path.join(p, 'config.json')), 0o600);
    assert.equal(modo(path.join(p, 'estado.json')), 0o600);
    assert.equal(modo(path.join(p, 'configs')), 0o700);
    assert.equal(modo(path.join(p, 'configs', '2s.json')), 0o600);
    assert.equal(modo(fora), 0o644, 'não segue ligações');
    assert.equal(modo(path.join(p, 'README.md')), 0o644);
    fecharPermissoes(path.join(p, 'não-existe')); // nunca lança: não pode impedir a CLI de abrir
    assert.match(ler('cli/src/principal.js'), /fecharPermissoes\(/);
});
