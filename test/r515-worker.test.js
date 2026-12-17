const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// R515 (D424, D422): duas escritas novas no Worker, ambas atrás de uma chave.
// 1. `PUT /api/nightly/<ficheiro>`: o CI publica uma nightly. A chave de publicação só escreve em `nightly/`, só ficheiros com nome de
//    nightly (nunca o instalar.sh: quem a roubasse não trocava o instalador de ninguém), nunca por cima de um ficheiro com versão, e o
//    latest.json só depois do zip, do .sha256 e do .sig. O Worker guarda só o sha256 dela (segredo NIGHTLY_PUBLICAR_SHA256).
// 2. `POST /api/diagnostico`: um tester aprovado envia o diagnóstico que o `sniper enviar-diagnostico` lhe mostrou. Vai para um bucket
//    privado (DIAGNOSTICOS, que apaga ao fim de 30 dias) e a resposta é um código curto para mandar ao dono.
const carregar = () => import(path.join(__dirname, '..', 'site', 'worker.mjs'));
const sha = (/** @type {string} */ t) => crypto.createHash('sha256').update(t).digest('hex');
const PUBLICAR = 'token-de-publicacao-das-nightlies-0123456789';
const TESTER = 'chave-de-um-tester-beta-0123456789';
const V = '2.1.0-beta.515.nightly.202612170317';
const ZIP = `sniper-v${V}.zip`;

function r2Falso(/** @type {Record<string, string>} */ inicial = {}) {
    /** @type {Map<string, { corpo: string, op: any }>} */
    const m = new Map(Object.entries(inicial).map(([k, v]) => [k, { corpo: v, op: {} }]));
    const obj = (/** @type {string} */ k) => ({ body: m.get(k)?.corpo, httpEtag: `"${k}"`, writeHttpMetadata: () => {} });
    return {
        m,
        get: async (/** @type {string} */ k) => (m.has(k) ? obj(k) : null),
        head: async (/** @type {string} */ k) => (m.has(k) ? obj(k) : null),
        put: async (/** @type {string} */ k, /** @type {any} */ corpo, /** @type {any} */ op = {}) => {
            m.set(k, { corpo: typeof corpo === 'string' ? corpo : Buffer.from(corpo).toString('utf8'), op });
        }
    };
}
function ambiente({ segredo = sha(PUBLICAR), r2 = {} } = {}) {
    return {
        RELEASES: r2Falso(r2), DIAGNOSTICOS: r2Falso(),
        ASSETS: { fetch: async () => new Response('site') },
        NIGHTLY_PUBLICAR_SHA256: segredo,
        TESTERS: {
            prepare: (/** @type {string} */ sql) => ({ bind: (/** @type {any[]} */ ...a) => ({
                first: async () => (/chave_sha256 = \?1 AND estado = 'aprovado'/.test(sql) && a[0] === sha(TESTER) ? { canais: 'beta', email: 'beta@exemplo.invalid' } : null)
            }) })
        }
    };
}
const pedir = async (/** @type {string} */ caminho, /** @type {RequestInit} */ op, env = ambiente()) => {
    const { default: w } = await carregar();
    const r = await w.fetch(new Request(`https://rodrigonascimento.dev${caminho}`, op), env);
    return { r, env, corpo: await r.text() };
};
const pub = (/** @type {string} */ corpo, chave = PUBLICAR) => ({ method: 'PUT', body: corpo, headers: { authorization: `Bearer ${chave}` } });
const latest = (v = V) => JSON.stringify({ versao: v, ficheiro: `sniper-v${v}.zip`, sha256: 'a'.repeat(64), tamanho: 3, assinatura: `sniper-v${v}.zip.sig`, commit: 'c'.repeat(40) });

test('515: publicar uma nightly: os ficheiros vão para nightly/, e o latest.json só depois do zip, do sha256 e do sig', async () => {
    const env = ambiente();
    assert.equal((await pedir('/api/nightly/latest.json', pub(latest()), env)).r.status, 409, 'sem o zip ainda não');
    for (const f of [ZIP, `${ZIP}.sha256`, `${ZIP}.sig`, 'NOTAS.md']) {
        const { r, corpo } = await pedir(`/api/nightly/${f}`, pub(`conteudo de ${f}`), env);
        assert.equal(r.status, 201, f);
        assert.equal(JSON.parse(corpo).sha256, sha(`conteudo de ${f}`));
    }
    assert.equal((await pedir('/api/nightly/latest.json', pub(latest()), env)).r.status, 201);
    assert.deepEqual([...env.RELEASES.m.keys()].sort(), [`nightly/${ZIP}`, `nightly/${ZIP}.sha256`, `nightly/${ZIP}.sig`, 'nightly/NOTAS.md', 'nightly/latest.json'].sort());
    assert.equal(env.RELEASES.m.get('nightly/latest.json')?.op.httpMetadata.cacheControl, 'no-cache');
    assert.match(env.RELEASES.m.get(`nightly/${ZIP}`)?.op.httpMetadata.cacheControl, /immutable/);
});

test('515: sem a chave de publicação, com outra, ou sem o segredo no Worker, não escreve nada', async () => {
    for (const [op, env, estado] of [
        [{ method: 'PUT', body: 'x' }, ambiente(), 401],
        [pub('x', 'outra-chave-qualquer-0123456789abcdef'), ambiente(), 403],
        [pub('x', TESTER), ambiente(), 403],
        [pub('x'), ambiente({ segredo: '' }), 403]
    ]) {
        const { r } = await pedir(`/api/nightly/${ZIP}`, /** @type {RequestInit} */ (op), /** @type {any} */ (env));
        assert.equal(r.status, estado);
        assert.equal(/** @type {any} */ (env).RELEASES.m.size, 0);
    }
});

test('515: só ficheiros de nightly, nunca o instalador, uma release, outro canal ou um caminho estranho', async () => {
    for (const f of ['instalar.sh', 'sniper-v2.1.0-beta.515.zip', '..%2Flatest.json', 'beta/latest.json', `${ZIP}.exe`]) {
        const env = ambiente();
        const { r } = await pedir(`/api/nightly/${f}`, pub('x'), env);
        assert.ok([400, 404].includes(r.status), `${f}: ${r.status}`);
        assert.equal(env.RELEASES.m.size, 0, f);
    }
});

test('515: um ficheiro com versão nunca se escreve por cima, e um latest.json estranho recusa-se', async () => {
    const env = ambiente({ r2: { [`nightly/${ZIP}`]: 'antigo', [`nightly/${ZIP}.sha256`]: 's', [`nightly/${ZIP}.sig`]: 'g' } });
    assert.equal((await pedir(`/api/nightly/${ZIP}`, pub('novo'), env)).r.status, 409);
    assert.equal(env.RELEASES.m.get(`nightly/${ZIP}`)?.corpo, 'antigo');
    for (const corpo of ['não é json', latest('2.1.0-beta.515'), JSON.stringify({ versao: V, ficheiro: 'outro.zip' })]) {
        assert.equal((await pedir('/api/nightly/latest.json', pub(corpo), env)).r.status, 400, corpo);
    }
});

test('515: os outros métodos em /api/nightly continuam a dar 405', async () => {
    assert.equal((await pedir(`/api/nightly/${ZIP}`, { method: 'POST', body: 'x', headers: { authorization: `Bearer ${PUBLICAR}` } })).r.status, 405);
});

test('515: a nightly publicada serve-se como um canal fechado (o nome de versão nightly passa)', async () => {
    const env = ambiente({ r2: { [`nightly/${ZIP}`]: 'Z' } });
    assert.equal((await pedir(`/nightly/${ZIP}`, { method: 'GET' }, env)).r.status, 401);
});

test('515: o diagnóstico de um tester aprovado vai para o bucket privado e devolve um código curto', async () => {
    const env = ambiente();
    const corpo = JSON.stringify({ versao: V, registos: 'linhas' });
    const { r, corpo: resposta } = await pedir('/api/diagnostico', { method: 'POST', body: corpo, headers: { authorization: `Bearer ${TESTER}`, 'content-type': 'application/json' } }, env);
    assert.equal(r.status, 201);
    const { codigo } = JSON.parse(resposta);
    assert.match(codigo, /^[a-hjkmnp-z2-9]{8}$/);
    assert.equal(env.DIAGNOSTICOS.m.get(`${codigo}.json`)?.corpo, corpo);
    assert.equal(env.RELEASES.m.size, 0, 'nunca no bucket das releases');
    assert.ok(!JSON.stringify([...env.DIAGNOSTICOS.m.values()]).includes(TESTER), 'a chave não se guarda');
});

test('515: diagnóstico sem chave, com uma recusada, que não é JSON ou grande demais: recusado, nada guardado', async () => {
    for (const [op, estado] of [
        [{ method: 'POST', body: '{}' }, 401],
        [{ method: 'POST', body: '{}', headers: { authorization: 'Bearer chave-que-nao-existe-0123456789' } }, 403],
        [{ method: 'POST', body: 'não é json', headers: { authorization: `Bearer ${TESTER}` } }, 400],
        [{ method: 'POST', body: JSON.stringify({ x: 'a'.repeat(2 * 1024 * 1024) }), headers: { authorization: `Bearer ${TESTER}` } }, 413]
    ]) {
        const env = ambiente();
        const { r } = await pedir('/api/diagnostico', /** @type {RequestInit} */ (op), env);
        assert.equal(r.status, estado);
        assert.equal(env.DIAGNOSTICOS.m.size, 0);
    }
});

test('515: o wrangler.json liga o bucket privado dos diagnósticos', () => {
    const w = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'wrangler.json'), 'utf8'));
    assert.ok(w.r2_buckets.some((/** @type {any} */ b) => b.binding === 'DIAGNOSTICOS' && b.bucket_name === 'sniper-diagnosticos'));
});

// R516 (D426): a chave de publicação também escreve o nightly/releases.json, mas só um histórico de nightlies que se percebe.
test('516: o histórico das nightlies aceita-se se for válido; lixo ou versões que não são nightly recusam-se', async () => {
    const bom = JSON.stringify({ formato: 1, releases: [{ versao: V, data: '2026-12-17T03:17:00Z', sha256: 'a'.repeat(64), tamanho: 3, commit: 'c'.repeat(40), alteracoes: ['x'] }] });
    const env = ambiente();
    assert.equal((await pedir('/api/nightly/releases.json', pub(bom), env)).r.status, 201);
    assert.equal(env.RELEASES.m.get('nightly/releases.json')?.op.httpMetadata.cacheControl, 'no-cache');
    for (const mau of ['lixo', JSON.stringify({ formato: 1, releases: [{ versao: '2.1.0-beta.515' }] })]) {
        const e = ambiente();
        assert.equal((await pedir('/api/nightly/releases.json', pub(mau), e)).r.status, 400);
        assert.equal(e.RELEASES.m.size, 0);
    }
});
