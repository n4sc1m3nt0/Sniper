const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

// R514 (D419, D420): os canais `stable`, `beta` e `nightly` no Worker, e a inscrição dos beta testers. O `stable` é a raiz de sempre;
// o `latest.json` de cada canal é público; os zips de `beta/` e `nightly/` só saem com a chave de um tester aprovado para esse canal.
// O Worker guarda só o sha256 da chave. Aqui o R2, o D1 e os ficheiros estáticos são falsos.
const carregar = () => import(path.join(__dirname, '..', 'site', 'worker.mjs'));
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t).digest('hex');

const CHAVE_BETA = 'chave-de-um-tester-beta-0123456789';
const CHAVE_REVOGADA = 'chave-de-um-tester-revogado-012345';
const CHAVE_NIGHTLY = 'chave-de-um-tester-nightly-0123456';

/** Um D1 falso com a tabela `testers`: responde às consultas que o Worker faz e guarda as inscrições. */
function d1Falso() {
    /** @type {{ email: string, sistema: string, estado: string, canais: string, chave_sha256: string|null }[]} */
    const linhas = [
        { email: 'beta@exemplo.invalid', sistema: 'mac', estado: 'aprovado', canais: 'beta', chave_sha256: sha(CHAVE_BETA) },
        { email: 'fora@exemplo.invalid', sistema: 'linux', estado: 'revogado', canais: 'beta', chave_sha256: sha(CHAVE_REVOGADA) },
        { email: 'noite@exemplo.invalid', sistema: 'linux', estado: 'aprovado', canais: 'beta,nightly', chave_sha256: sha(CHAVE_NIGHTLY) }
    ];
    /** @type {string[]} */
    const consultas = [];
    return {
        linhas, consultas,
        prepare: (/** @type {string} */ sql) => ({
            bind: (/** @type {any[]} */ ...args) => ({
                first: async () => {
                    consultas.push(sql);
                    if (/FROM dispositivos WHERE token_sha256/i.test(sql)) return null; // R530: aqui ninguém ligou um computador; só chaves antigas
                    if (/FROM testers WHERE chave_sha256/i.test(sql)) return linhas.find(l => l.chave_sha256 === args[0] && l.estado === 'aprovado') || null;
                    throw new Error(`consulta inesperada: ${sql}`);
                },
                run: async () => {
                    consultas.push(sql);
                    if (/^INSERT/i.test(sql)) {
                        if (!linhas.some(l => l.email === args[0])) linhas.push({ email: args[0], sistema: args[1], estado: 'pendente', canais: 'beta', chave_sha256: null });
                        return { success: true };
                    }
                    throw new Error(`escrita inesperada: ${sql}`);
                }
            })
        })
    };
}

function ambiente() {
    const objetos = {
        'latest.json': '{"versao":"2.1.0"}', 'sniper-v2.1.0.zip': 'ZIP-STABLE',
        'beta/latest.json': '{"versao":"2.1.0-beta.514"}', 'beta/instalar.sh': '#!/usr/bin/env bash beta', 'beta/sniper-v2.1.0-beta.514.zip': 'ZIP-BETA', 'beta/sniper-v2.1.0-beta.514.zip.sig': 'SIG-BETA',
        'nightly/latest.json': '{"versao":"2.1.0-beta.515"}', 'nightly/sniper-v2.1.0-beta.515.zip': 'ZIP-NIGHTLY'
    };
    const objeto = (/** @type {string} */ k) => ({ body: objetos[k], httpEtag: `"${k}"`, writeHttpMetadata: (/** @type {Headers} */ h) => h.set('content-type', 'application/octet-stream') });
    /** @type {string[]} */
    const estaticos = [];
    /** @type {any[]} */
    const pontos = [];
    return {
        RELEASES: { get: async (/** @type {string} */ k) => (k in objetos ? objeto(k) : null), head: async (/** @type {string} */ k) => (k in objetos ? objeto(k) : null) },
        ASSETS: { fetch: async (/** @type {Request} */ r) => { estaticos.push(new URL(r.url).pathname); return new Response('site'); } },
        TESTERS: d1Falso(),
        CONTAGEM: { writeDataPoint: (/** @type {any} */ p) => pontos.push(p) },
        estaticos, pontos
    };
}

const pedir = async (/** @type {string} */ caminho, /** @type {RequestInit} */ op = {}, env = ambiente()) => {
    const { default: worker } = await carregar();
    const r = await worker.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, op), env);
    return { r, env, corpo: await r.text() };
};
const comChave = (/** @type {string} */ chave) => ({ headers: { authorization: `Bearer ${chave}` } });

test('514: o stable continua na raiz, aberto a todos', async () => {
    assert.equal((await pedir('/latest.json')).corpo, '{"versao":"2.1.0"}');
    assert.equal((await pedir('/sniper-v2.1.0.zip')).corpo, 'ZIP-STABLE');
});

test('514: o latest.json, o instalador e as notas de cada canal são públicos; só os zips pedem a chave', async () => {
    assert.equal((await pedir('/beta/latest.json')).corpo, '{"versao":"2.1.0-beta.514"}');
    assert.equal((await pedir('/beta/instalar.sh')).corpo, '#!/usr/bin/env bash beta');
    assert.equal((await pedir('/nightly/latest.json')).corpo, '{"versao":"2.1.0-beta.515"}');
});

test('514: os zips do beta pedem a chave: sem ela 401, com uma inválida ou revogada 403, sem ler o R2', async () => {
    const sem = await pedir('/beta/sniper-v2.1.0-beta.514.zip');
    assert.equal(sem.r.status, 401);
    assert.match(sem.r.headers.get('www-authenticate') || '', /Bearer/);
    assert.doesNotMatch(sem.corpo, /ZIP/);
    for (const chave of ['chave-que-ninguem-tem-0123456789ab', CHAVE_REVOGADA]) {
        const r = await pedir('/beta/sniper-v2.1.0-beta.514.zip', comChave(chave));
        assert.equal(r.r.status, 403, chave);
        assert.doesNotMatch(r.corpo, /ZIP/);
    }
});

test('514: com a chave de um tester aprovado, os zips do canal saem; a assinatura também', async () => {
    assert.equal((await pedir('/beta/sniper-v2.1.0-beta.514.zip', comChave(CHAVE_BETA))).corpo, 'ZIP-BETA');
    assert.equal((await pedir('/beta/sniper-v2.1.0-beta.514.zip.sig', comChave(CHAVE_BETA))).corpo, 'SIG-BETA');
});

test('514: a chave só abre os canais do tester (o beta não abre o nightly)', async () => {
    assert.equal((await pedir('/nightly/sniper-v2.1.0-beta.515.zip', comChave(CHAVE_BETA))).r.status, 403);
    assert.equal((await pedir('/nightly/sniper-v2.1.0-beta.515.zip', comChave(CHAVE_NIGHTLY))).corpo, 'ZIP-NIGHTLY');
});

test('514: o Worker procura a chave pelo sha256, nunca pela chave em claro', async () => {
    const { env } = await pedir('/beta/sniper-v2.1.0-beta.514.zip', comChave(CHAVE_BETA));
    assert.ok(env.TESTERS.consultas.length > 0);
    assert.ok(env.TESTERS.consultas.every(c => !c.includes(CHAVE_BETA)));
});

test('514: a contagem diz o canal e a versão, nunca a chave nem quem', async () => {
    const { env } = await pedir('/beta/sniper-v2.1.0-beta.514.zip', comChave(CHAVE_BETA));
    assert.equal(env.pontos.length, 1);
    const texto = JSON.stringify(env.pontos[0]);
    assert.match(texto, /"beta"/);
    assert.match(texto, /2\.1\.0-beta\.514/);
    assert.doesNotMatch(texto, new RegExp(`${CHAVE_BETA}|${sha(CHAVE_BETA)}|beta@exemplo`));
});

const inscrever = (/** @type {Record<string, string>} */ campos, env = ambiente()) => /** @type {Promise<{ r: Response, env: ReturnType<typeof ambiente>, corpo: string }>} */ (
    pedir('/api/testers', { method: 'POST', body: new URLSearchParams(campos), headers: { 'content-type': 'application/x-www-form-urlencoded' } }, env));

test('514: a inscrição guarda o email e o sistema como pendente e manda para a página de obrigado', async () => {
    const { r, env } = await inscrever({ email: 'Nova@Exemplo.Invalid', sistema: 'mac', aceito: 'sim' });
    assert.equal(r.status, 303);
    assert.equal(r.headers.get('location'), '/testers/obrigado');
    const nova = env.TESTERS.linhas.find(l => l.email === 'nova@exemplo.invalid');
    assert.ok(nova, 'o email fica em minúsculas');
    assert.equal(nova.estado, 'pendente');
    assert.equal(nova.chave_sha256, null, 'a chave só nasce quando o dono aprova');
});

test('514: a inscrição recusa um email inválido, um sistema desconhecido e a falta do consentimento; não guarda nada', async () => {
    for (const campos of /** @type {Record<string, string>[]} */ ([{ email: 'nao-e-email', sistema: 'mac', aceito: 'sim' }, { email: 'a@exemplo.invalid', sistema: 'windows', aceito: 'sim' }, { email: 'a@exemplo.invalid', sistema: 'mac' }, { email: `${'a'.repeat(250)}@exemplo.invalid`, sistema: 'mac', aceito: 'sim' }])) {
        const { r, env } = await inscrever(campos);
        assert.equal(r.status, 400, JSON.stringify(campos).slice(0, 80));
        assert.equal(env.TESTERS.linhas.length, 3);
    }
});

test('514: o campo escondido (contra robôs) faz de conta que inscreveu, mas não guarda nada', async () => {
    const { r, env } = await inscrever({ email: 'robo@exemplo.invalid', sistema: 'mac', aceito: 'sim', site: 'http://spam.invalid' });
    assert.equal(r.status, 303);
    assert.equal(env.TESTERS.linhas.length, 3);
});

test('514: inscrever o mesmo email duas vezes não duplica nem muda o estado', async () => {
    const env = ambiente();
    await inscrever({ email: 'beta@exemplo.invalid', sistema: 'linux', aceito: 'sim' }, env);
    assert.equal(env.TESTERS.linhas.filter(l => l.email === 'beta@exemplo.invalid').length, 1);
    assert.equal(env.TESTERS.linhas[0].estado, 'aprovado');
});

test('514: fora da inscrição, o Worker continua a aceitar só GET e HEAD', async () => {
    assert.equal((await pedir('/beta/latest.json', { method: 'POST' })).r.status, 405);
    assert.equal((await pedir('/', { method: 'POST' })).r.status, 405);
});

test('514: o wrangler.json manda os canais e a inscrição ao Worker e liga o D1', () => {
    const w = JSON.parse(require('node:fs').readFileSync(path.join(__dirname, '..', 'site', 'wrangler.json'), 'utf8'));
    for (const p of ['/beta/*', '/nightly/*', '/api/*']) assert.ok(w.assets.run_worker_first.includes(p), p);
    assert.ok(w.d1_databases.some((/** @type {any} */ d) => d.binding === 'TESTERS'));
});
