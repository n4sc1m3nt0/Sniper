const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { releaseR2 } = require('./ajudas/release-r2.js');
const { atualizar } = require('../scripts/atualizar.js');

// R514 (D419, D420): o `sniper atualizar` de um beta tester continua no canal dele. Lê ~/.config/sniper/acesso.json (escrito pelo
// instalador), vai ao latest.json do canal, que é público, sem a chave, e manda a chave só nos pedidos do zip, do .sha256 e do .sig.
// Sem esse ficheiro, é a stable de sempre. R530: o ficheiro guarda a ligação deste computador ({ canal, token }); a troca da chave
// antiga ({ canal, chave }) está no r530-cliente. Aqui os pedidos vão a um `obter` falso, que lê de uma pasta e regista os cabeçalhos.
const ATUAL = '2.1.0-beta.509';
const NOVA = '2.1.0-beta.514';
const CHAVE = 'AbCdEf0123456789_-AbCdEf0123456789';
const versaoMjs = (/** @type {string} */ v) => `export const APP_VERSION = "${v}";\n`;

function mundo(/** @type {object|null} */ acesso, /** @type {Record<string, string>} */ envExtra = {}) {
    const mae = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r514a-'));
    const raiz = path.join(mae, 'sniper');
    const casa = path.join(mae, 'casa');
    fs.mkdirSync(raiz); fs.mkdirSync(casa);
    fs.writeFileSync(path.join(raiz, 'version.mjs'), versaoMjs(ATUAL));
    fs.copyFileSync(path.join(__dirname, '..', 'instalar.sh'), path.join(raiz, 'instalar.sh'));
    if (acesso) {
        fs.mkdirSync(path.join(casa, '.config', 'sniper'), { recursive: true });
        fs.writeFileSync(path.join(casa, '.config', 'sniper', 'acesso.json'), JSON.stringify(acesso), { mode: 0o600 });
    }
    const rel = releaseR2({ versao: NOVA, prefixo: 'sniper-r514a', conteudo: o => {
        fs.writeFileSync(path.join(o, 'version.mjs'), versaoMjs(NOVA));
        fs.mkdirSync(path.join(o, 'scripts'));
        fs.writeFileSync(path.join(o, 'scripts', 'instalar-comando.js'), '// falso\n');
    } });
    /** @type {{ url: string, cabecalhos: Record<string, string> }[]} */
    const pedidos = [];
    // a release nova está só no canal beta; na raiz (stable) fica a versão que já se tem
    const obter = async (/** @type {string} */ url, /** @type {Record<string, string>} */ cabecalhos = {}) => {
        pedidos.push({ url, cabecalhos });
        const caminho = new URL(url).pathname;
        if (caminho === '/latest.json') return Buffer.from(JSON.stringify({ versao: ATUAL, ficheiro: `sniper-v${ATUAL}.zip` }));
        const m = /^\/(beta|nightly)\/(.+)$/.exec(caminho);
        if (!m) throw new Error(`${url} respondeu 404`);
        if (m[2] !== 'latest.json' && cabecalhos.authorization !== `Bearer ${CHAVE}`) throw new Error(`${url} respondeu 403`);
        return fs.readFileSync(path.join(rel.base, m[2]));
    };
    const saida = [];
    const correr = () => atualizar({
        raiz, casa, plataforma: 'darwin', uid: 501, agora: new Date('2027-01-10T12:00:00'),
        env: { SNIPER_BASE_URL: 'https://exemplo.invalid', SNIPER_CHAVE_PUBLICA: rel.chavePublica, ...envExtra },
        executar: () => ({ status: 0, stdout: '', stderr: '' }), escrever: t => saida.push(t), obter
    });
    return { mae, raiz, casa, pedidos, saida, correr, rel };
}

test('514: um tester do beta atualiza para a versão do canal beta, com a chave só nos ficheiros do zip', async () => {
    const m = mundo({ canal: 'beta', token: CHAVE });
    const r = await m.correr();
    assert.equal(r.atualizado, true);
    assert.equal(r.versao, NOVA);
    const latest = m.pedidos.find(p => p.url.endsWith('/beta/latest.json'));
    assert.ok(latest, 'leu o latest.json do canal');
    assert.equal(latest.cabecalhos.authorization, undefined, 'o latest.json vai sem a chave');
    const doZip = m.pedidos.filter(p => /sniper-v.*\.zip/.test(p.url));
    assert.equal(doZip.length, 3);
    for (const p of doZip) assert.equal(p.cabecalhos.authorization, `Bearer ${CHAVE}`);
    assert.ok(!m.saida.join('\n').includes(CHAVE), 'a chave nunca se escreve');
});

test('514: sem acesso.json é a stable de sempre, sem chave', async () => {
    const m = mundo(null);
    const r = await m.correr();
    assert.equal(r.atualizado, false, 'a stable não tem nada mais novo');
    assert.deepEqual(m.pedidos.map(p => new URL(p.url).pathname), ['/latest.json']);
});

test('514: um acesso.json estragado ou com um canal desconhecido não se usa: diz porquê e não descarrega nada', async () => {
    for (const acesso of [{ canal: 'alpha', chave: CHAVE }, { canal: 'beta', chave: 'curta' }, { canal: 'beta', chave: 'com espaço 0123456789abcdef' }]) {
        const m = mundo(acesso);
        await assert.rejects(m.correr(), /acesso\.json/);
        assert.deepEqual(m.pedidos, []);
    }
});

test('514: uma ligação recusada (R530: um computador desligado) diz para correr sniper entrar, sem instalar nada', async () => {
    const m = mundo({ canal: 'beta', token: 'outra-ligacao-que-ja-nao-vale-012' });
    await assert.rejects(m.correr(), /sniper entrar/);
    assert.ok(!fs.readdirSync(m.mae).some(n => n.startsWith(`sniper-${NOVA}`)));
});

// R515 (D424): no canal nightly a assinatura confere-se com a chave das nightlies, e só com ela.
test('515: um tester das nightlies só aceita o que a chave das nightlies assinou', async () => {
    const outra = require('node:crypto').generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const recusa = mundo({ canal: 'nightly', token: CHAVE }, { SNIPER_CHAVE_NIGHTLY_PUBLICA: outra });
    await assert.rejects(recusa.correr(), /assinatura/);
    const aceita = mundo({ canal: 'nightly', token: CHAVE });
    const r = await atualizar({
        raiz: aceita.raiz, casa: aceita.casa, plataforma: 'darwin', uid: 501, agora: new Date('2027-01-10T12:00:00'),
        env: { SNIPER_BASE_URL: 'https://exemplo.invalid', SNIPER_CHAVE_PUBLICA: outra, SNIPER_CHAVE_NIGHTLY_PUBLICA: aceita.rel.chavePublica },
        executar: () => ({ status: 0, stdout: '', stderr: '' }), escrever: () => {},
        obter: async (url) => { const m = /\/nightly\/(.+)$/.exec(new URL(url).pathname); if (!m) throw new Error(`${url} respondeu 404`); return fs.readFileSync(path.join(aceita.rel.base, m[1])); }
    });
    assert.equal(r.atualizado, true);
});
