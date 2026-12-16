const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { configurarNightly } = require('../scripts/configurar-nightly.js');
const { chaveNightlyDoInstalador, chaveDoInstalador } = require('../src/releases.js');

// R515 (D424): as chaves das nightlies. A privada vai só pelo stdin do `gh secret set`; a de publicação vai para o GitHub e o Worker
// recebe só o sha256 dela; nenhuma vai nos argumentos nem na saída; a pública fica no instalar.sh, e a das releases não muda.
function copia() {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r515c-'));
    fs.copyFileSync(path.join(__dirname, '..', 'instalar.sh'), path.join(raiz, 'instalar.sh'));
    return raiz;
}

test('515: grava os dois segredos e o sha, e põe a pública certa no instalador', () => {
    const raiz = copia();
    const antes = fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8');
    /** @type {{ cmd: string, args: string[], input?: string }[]} */
    const chamadas = [];
    const log = [];
    configurarNightly({ raiz, correr: (cmd, args, op = {}) => { chamadas.push({ cmd, args, input: op.input }); return { status: 0, stderr: '' }; }, log: t => log.push(t) });
    assert.deepEqual(chamadas.map(c => `${c.cmd} ${c.args.join(' ')}`), ['gh secret set SNIPER_CHAVE_NIGHTLY', 'gh secret set SNIPER_PUBLICAR_NIGHTLY', 'npx --yes wrangler@4 secret put NIGHTLY_PUBLICAR_SHA256']);
    const [privada, publicar, sha] = chamadas.map(c => String(c.input));
    assert.match(privada, /BEGIN PRIVATE KEY/);
    assert.equal(sha, crypto.createHash('sha256').update(publicar).digest('hex'));
    const depois = fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8');
    const publica = chaveNightlyDoInstalador(depois);
    assert.equal(crypto.createPublicKey(crypto.createPrivateKey(privada)).export({ type: 'spki', format: 'pem' }).toString(), publica, 'a pública é a do par');
    assert.equal(chaveDoInstalador(depois), chaveDoInstalador(antes), 'a chave das releases não muda');
    assert.equal(depois.replace(/CHAVE_NIGHTLY='[^']*'/, ''), antes.replace(/CHAVE_NIGHTLY='[^']*'/, ''), 'nada mais muda');
    const tudo = JSON.stringify(chamadas.map(c => c.args)) + log.join('\n');
    assert.ok(!tudo.includes(publicar) && !tudo.includes('PRIVATE KEY'), 'nenhum segredo nos argumentos nem na saída');
});

test('515: se um segredo falha, o instalador fica como estava', () => {
    const raiz = copia();
    const antes = fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8');
    let n = 0;
    assert.throws(() => configurarNightly({ raiz, correr: () => (++n === 2 ? { status: 1, stderr: 'sem sessão' } : { status: 0, stderr: '' }), log: () => {} }), /SNIPER_PUBLICAR_NIGHTLY/);
    assert.equal(fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8'), antes);
});
