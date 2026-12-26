const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { gerarParDeChaves, verificarFicheiro } = require('../scripts/assinatura.js');
const { publicarNightly, carimbo } = require('../scripts/publicar-nightly.js');

// R515 (D424): o script do CI constrói a nightly do HEAD, assina-a e publica-a pelo Worker. Aqui o «site» é o próprio worker.mjs com
// um R2 em memória, e o repositório é um git temporário com um instalar.sh que tem a CHAVE_NIGHTLY de teste.
const PUBLICAR = 'token-de-publicacao-das-nightlies-0123456789';
const sha = (/** @type {string|Buffer} */ t) => crypto.createHash('sha256').update(t).digest('hex');
const AGORA = new Date('2026-12-17T03:17:42Z');

function repositorio(/** @type {string} */ publica) {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r515n-'));
    const g = (/** @type {string[]} */ a) => { const r = spawnSync('git', a, { cwd: raiz, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    g(['init', '-q']); g(['config', 'user.email', 't@exemplo.invalid']); g(['config', 'user.name', 't']);
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.1.0-beta.515";\n');
    fs.writeFileSync(path.join(raiz, 'instalar.sh'), `BASE_URL="\${SNIPER_BASE_URL:-https://exemplo.invalid}"\nCHAVE_NIGHTLY='${publica.trim()}'\n`);
    fs.writeFileSync(path.join(raiz, 'nao-seguido.txt'), 'fora do git');
    g(['add', 'version.mjs', 'instalar.sh']); g(['commit', '-qm', 'round 515: coisa']);
    return { raiz, commit: g(['rev-parse', 'HEAD']), g };
}

async function site() {
    const { default: worker } = await import(path.join(__dirname, '..', 'site', 'worker.mjs'));
    /** @type {Map<string, Buffer>} */
    const m = new Map();
    const obj = (/** @type {string} */ k) => ({ body: m.get(k), httpEtag: '"x"', writeHttpMetadata: () => {} });
    const env = {
        RELEASES: { get: async (/** @type {string} */ k) => (m.has(k) ? obj(k) : null), head: async (/** @type {string} */ k) => (m.has(k) ? obj(k) : null), put: async (/** @type {string} */ k, /** @type {ArrayBuffer} */ d) => { m.set(k, Buffer.from(d)); } },
        ASSETS: { fetch: async () => new Response('site', { status: 404 }) },
        NIGHTLY_PUBLICAR_SHA256: sha(PUBLICAR)
    };
    /** @type {string[]} */
    const pedidos = [];
    const pedir = /** @type {typeof fetch} */ (async (url, op = {}) => { pedidos.push(`${op.method || 'GET'} ${new URL(String(url)).pathname}`); return worker.fetch(new Request(String(url), op), env); });
    return { m, pedir, pedidos };
}

test('515: o carimbo é a hora UTC com 12 algarismos', () => assert.equal(carimbo(AGORA), '202612170317'));

test('515: publica a nightly do HEAD: zip com a versão da nightly, assinado com a chave das nightlies, latest.json por último', async () => {
    const par = gerarParDeChaves();
    const { raiz, commit } = repositorio(par.publicaPem);
    const s = await site();
    const log = [];
    const r = await publicarNightly({ raiz, agora: AGORA, pedir: s.pedir, log: t => log.push(t), env: { SNIPER_CHAVE_NIGHTLY: par.privadaPem, SNIPER_PUBLICAR_NIGHTLY: PUBLICAR } });
    const v = '2.1.0-beta.515.nightly.202612170317';
    assert.deepEqual(r, { novo: true, versao: v, commit });
    const puts = s.pedidos.filter(p => p.startsWith('PUT'));
    assert.deepEqual(puts, [`PUT /api/nightly/sniper-v${v}.zip`, `PUT /api/nightly/sniper-v${v}.zip.sha256`, `PUT /api/nightly/sniper-v${v}.zip.sig`, 'PUT /api/nightly/NOTAS.md', 'PUT /api/nightly/latest.json', 'PUT /api/nightly/releases.json']); // R516: o histórico depois
    const zip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r515z-')), 'n.zip');
    fs.writeFileSync(zip, /** @type {Buffer} */ (s.m.get(`nightly/sniper-v${v}.zip`)));
    assert.ok(verificarFicheiro(zip, String(s.m.get(`nightly/sniper-v${v}.zip.sig`)).trim(), par.publicaPem));
    assert.match(spawnSync('unzip', ['-p', zip, 'version.mjs'], { encoding: 'utf8' }).stdout, new RegExp(`APP_VERSION = "${v.replaceAll('.', '\\.')}"`));
    assert.ok(!spawnSync('unzip', ['-l', zip], { encoding: 'utf8' }).stdout.includes('nao-seguido.txt'), 'só o que o git segue');
    const latest = JSON.parse(String(s.m.get('nightly/latest.json')));
    assert.equal(latest.commit, commit);
    assert.equal(latest.sha256, sha(fs.readFileSync(zip)));
    assert.ok(!log.join('\n').includes(PUBLICAR) && !log.join('\n').includes('PRIVATE KEY'), 'nenhuma chave na saída');
});

// R516 (D426): cada nightly entra no nightly/releases.json (as últimas 14), com os commits desde a anterior; é o que a página desenha.
test('516: a nightly entra no histórico das nightlies, com os commits desde a anterior, depois do latest.json', async () => {
    const par = gerarParDeChaves();
    const { raiz, commit, g } = repositorio(par.publicaPem);
    const s = await site();
    const env = { SNIPER_CHAVE_NIGHTLY: par.privadaPem, SNIPER_PUBLICAR_NIGHTLY: PUBLICAR };
    await publicarNightly({ raiz, agora: AGORA, pedir: s.pedir, log: () => {}, env });
    const puts = s.pedidos.filter(p => p.startsWith('PUT'));
    assert.deepEqual(puts.slice(-2), ['PUT /api/nightly/latest.json', 'PUT /api/nightly/releases.json']);
    let h = JSON.parse(String(s.m.get('nightly/releases.json')));
    assert.deepEqual(h.releases.map((/** @type {any} */ e) => [e.versao, e.commit, e.alteracoes]), [['2.1.0-beta.515.nightly.202612170317', commit, ['round 515: coisa']]]);
    for (const m of ['mais uma', 'o painel do dono', 'e outra']) { fs.writeFileSync(path.join(raiz, `${m}.txt`), m); g(['add', '.']); g(['commit', '-qm', m]); }
    await publicarNightly({ raiz, agora: new Date('2026-12-18T03:17:00Z'), pedir: s.pedir, log: () => {}, env });
    h = JSON.parse(String(s.m.get('nightly/releases.json')));
    assert.deepEqual(h.releases.map((/** @type {any} */ e) => e.alteracoes), [['e outra', 'mais uma'], ['round 515: coisa']]);
    assert.doesNotMatch(String(s.m.get('nightly/NOTAS.md')), /dono/, 'R547 (D476): os commits com expressões internas não se publicam');
    assert.match(String(s.m.get('nightly/NOTAS.md')), /- e outra\n- mais uma/);
    assert.equal((await (await s.pedir('https://exemplo.invalid/nightly/releases.json')).text()), String(s.m.get('nightly/releases.json')), 'é público');
});

test('515: sem commit novo não faz nada; com --so-verificar só diz se há', async () => {
    const par = gerarParDeChaves();
    const { raiz, g } = repositorio(par.publicaPem);
    const s = await site();
    const env = { SNIPER_CHAVE_NIGHTLY: par.privadaPem, SNIPER_PUBLICAR_NIGHTLY: PUBLICAR };
    assert.equal((await publicarNightly({ raiz, agora: AGORA, pedir: s.pedir, log: () => {}, env, soVerificar: true })).novo, true);
    assert.equal(s.m.size, 0, 'a verificação não publica');
    await publicarNightly({ raiz, agora: AGORA, pedir: s.pedir, log: () => {}, env });
    const antes = s.m.size;
    assert.equal((await publicarNightly({ raiz, agora: new Date('2026-12-18T03:17:00Z'), pedir: s.pedir, log: () => {}, env })).novo, false);
    assert.equal(s.m.size, antes);
    fs.writeFileSync(path.join(raiz, 'outro.txt'), 'x'); g(['add', 'outro.txt']); g(['commit', '-qm', 'mais']);
    assert.equal((await publicarNightly({ raiz, agora: new Date('2026-12-18T03:17:00Z'), pedir: s.pedir, log: () => {}, env })).versao, '2.1.0-beta.515.nightly.202612180317');
});

test('515: um segredo que não é a chave do instalador para antes de enviar; sem segredos também', async () => {
    const { raiz } = repositorio(gerarParDeChaves().publicaPem);
    const s = await site();
    await assert.rejects(publicarNightly({ raiz, agora: AGORA, pedir: s.pedir, log: () => {}, env: { SNIPER_CHAVE_NIGHTLY: gerarParDeChaves().privadaPem, SNIPER_PUBLICAR_NIGHTLY: PUBLICAR } }), /CHAVE_NIGHTLY/);
    await assert.rejects(publicarNightly({ raiz, agora: AGORA, pedir: s.pedir, log: () => {}, env: {} }), /segredos/);
    assert.equal(s.m.size, 0);
});

test('515: uma chave de publicação errada não deixa nada publicado', async () => {
    const par = gerarParDeChaves();
    const { raiz } = repositorio(par.publicaPem);
    const s = await site();
    await assert.rejects(publicarNightly({ raiz, agora: AGORA, pedir: s.pedir, log: () => {}, env: { SNIPER_CHAVE_NIGHTLY: par.privadaPem, SNIPER_PUBLICAR_NIGHTLY: 'outra-chave-de-publicacao-0123456789' } }), /403/);
    assert.equal(s.m.size, 0);
});

test('515: o workflow das nightlies: à noite e à mão, só no main, testes antes, segredos só no último passo, ações fixadas por SHA', () => {
    const texto = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'nightly.yml'), 'utf8');
    const linhas = texto.split('\n').filter(l => !/^\s*#/.test(l));
    const corpo = linhas.join('\n');
    assert.match(corpo, /schedule:\n\s+- cron: '\d+ \d+ \* \* \*'/);
    assert.match(corpo, /workflow_dispatch:/);
    assert.match(corpo, /permissions:\n\s+contents: read/);
    assert.match(corpo, /ref: main/);
    assert.match(corpo, /DRY_RUN: 'true'/);
    const passos = corpo.split(/\n\s+- (?=uses:|id:|if:|run:)/);
    const comSegredos = passos.filter(p => /secrets\./.test(p));
    assert.equal(comSegredos.length, 1);
    assert.match(comSegredos[0], /run: node scripts\/publicar-nightly\.js\n/);
    assert.ok(passos.indexOf(comSegredos[0]) === passos.length - 1, 'é o último passo');
    for (const t of ['npm run check', 'npm --prefix cli test']) assert.ok(corpo.indexOf(t) < corpo.indexOf('run: node scripts/publicar-nightly.js\n'), t);
    for (const l of linhas.filter(l => /uses:/.test(l))) assert.match(l, /uses: actions\/[a-z-]+@[0-9a-f]{40} # v\d/);
    assert.doesNotMatch(corpo, /DRY_RUN: 'false'|SNIPER_CHAVE_PRIVADA|sniper-release\.key/);
});
