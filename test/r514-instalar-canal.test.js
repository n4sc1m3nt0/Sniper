const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { releaseR2, ambienteR2 } = require('./ajudas/release-r2.js');

// R514 (D419, D420): `curl … | bash -s -- --chave <chave> [--canal nightly]` instala do canal beta (ou nightly), que vive em `beta/`
// (ou `nightly/`) no R2. A chave só vai nos pedidos dos zips, num cabeçalho lido de um ficheiro (nunca na linha de comandos, onde o
// `ps` a mostraria), nunca se imprime, e fica guardada em ~/.config/sniper/acesso.json, só legível pelo dono, para o `sniper atualizar`.
// Aqui o R2 é uma pasta em `file://` e o `curl` é um embrulho que regista os argumentos e o cabeçalho que recebe.
const SCRIPT = path.join(__dirname, '..', 'instalar.sh');
const VERSAO = '2.1.0-beta.514';
const CHAVE = 'AbCdEf0123456789_-AbCdEf0123456789';

function cenario(canal = 'beta') {
    const rel = releaseR2({ versao: VERSAO, prefixo: 'sniper-r514', conteudo: p => fs.writeFileSync(path.join(p, 'version.mjs'), `export const APP_VERSION = "${VERSAO}";\n`) });
    if (canal !== 'stable') { // a release do canal vai para a subpasta; na raiz fica só uma stable antiga que não pode ser a instalada
        const dir = path.join(rel.base, canal);
        fs.mkdirSync(dir);
        for (const f of fs.readdirSync(rel.base)) if (f !== canal) fs.renameSync(path.join(rel.base, f), path.join(dir, f));
        fs.writeFileSync(path.join(rel.base, 'latest.json'), '{"versao":"2.1.0-beta.509","ficheiro":"sniper-v2.1.0-beta.509.zip"}\n');
    }
    const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r514-casa-'));
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r514-bin-'));
    const registo = path.join(bin, 'curl.log');
    const curlReal = spawnSync('sh', ['-c', 'command -v curl'], { encoding: 'utf8' }).stdout.trim();
    // o embrulho: escreve cada chamada (os argumentos e, se houver -H @ficheiro, o conteúdo desse ficheiro) e passa ao curl verdadeiro
    fs.writeFileSync(path.join(bin, 'curl'), `#!/bin/sh
linha="ARGS: $*"
prev=""
for a in "$@"; do
  if [ "$prev" = "-H" ]; then case "$a" in @*) linha="$linha | CABECALHO: $(cat "\${a#@}")";; esac; fi
  prev="$a"
done
echo "$linha" >> "${registo}"
exec "${curlReal}" "$@"
`, { mode: 0o755 });
    return { ...rel, casa, bin, registo };
}

const instalar = (/** @type {ReturnType<typeof cenario>} */ c, /** @type {string[]} */ args, /** @type {Record<string, string>} */ extra = {}) => spawnSync('bash', [SCRIPT, ...args], {
    encoding: 'utf8',
    env: { PATH: `${c.bin}:${process.env.PATH}`, HOME: c.casa, ...ambienteR2(c), SNIPER_SEM_DEPENDENCIAS: '1', ...extra }
});
const chamadas = (/** @type {ReturnType<typeof cenario>} */ c) => fs.readFileSync(c.registo, 'utf8').trim().split('\n');

test('514: com --chave instala a versão do canal beta, não a stable', () => {
    const c = cenario();
    const r = instalar(c, ['--chave', CHAVE]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(fs.readFileSync(path.join(c.casa, 'sniper', 'version.mjs'), 'utf8'), /beta\.514/);
    assert.ok(chamadas(c).some(l => /\/beta\/latest\.json/.test(l)));
});

test('514: a chave vai só nos pedidos dos zips, por um ficheiro de cabeçalho; nunca nos argumentos nem na saída', () => {
    const c = cenario();
    const r = instalar(c, ['--chave', CHAVE]);
    assert.equal(r.status, 0, r.stderr);
    const ls = chamadas(c);
    for (const l of ls) assert.ok(!l.split(' | ')[0].includes(CHAVE), `a chave apareceu nos argumentos: ${l}`);
    const doZip = ls.filter(l => /sniper-v[^ ]*\.zip/.test(l.split(' | ')[0]));
    assert.equal(doZip.length, 3, 'o zip, o .sha256 e o .sig');
    for (const l of doZip) assert.match(l, new RegExp(`CABECALHO: Authorization: Bearer ${CHAVE}`));
    for (const l of ls.filter(l => /latest\.json/.test(l))) assert.doesNotMatch(l, /CABECALHO/, 'o latest.json é público: vai sem chave');
    assert.ok(!r.stdout.includes(CHAVE) && !r.stderr.includes(CHAVE), 'a chave nunca se imprime');
});

test('514: guarda o canal e a chave em ~/.config/sniper/acesso.json, só legível pelo dono', () => {
    const c = cenario();
    assert.equal(instalar(c, ['--chave', CHAVE]).status, 0);
    const f = path.join(c.casa, '.config', 'sniper', 'acesso.json');
    assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')), { canal: 'beta', chave: CHAVE });
    assert.equal(fs.statSync(f).mode & 0o777, 0o600);
});

test('514: --canal nightly com a chave vai à pasta nightly', () => {
    const c = cenario('nightly');
    const r = instalar(c, ['--chave', CHAVE, '--canal', 'nightly'], { SNIPER_CHAVE_NIGHTLY_PUBLICA: c.chavePublica }); // R515: a chave das nightlies
    assert.equal(r.status, 0, r.stderr);
    assert.ok(chamadas(c).some(l => /\/nightly\/latest\.json/.test(l)));
    assert.equal(JSON.parse(fs.readFileSync(path.join(c.casa, '.config', 'sniper', 'acesso.json'), 'utf8')).canal, 'nightly');
});

test('514: um canal desconhecido, uma chave mal formada ou uma opção estranha param antes de descarregar', () => {
    // R530: um canal fechado sem chave já não para aqui: liga o computador à conta (r530-instalar-ligar)
    for (const args of [['--canal', 'alpha', '--chave', CHAVE], ['--chave', 'curta'], ['--chave', 'tem espaços e $(coisas) 0123456789'], ['--qualquer']]) {
        const c = cenario();
        const r = instalar(c, args);
        assert.notEqual(r.status, 0, args.join(' '));
        assert.ok(!fs.existsSync(c.registo), `não descarregou nada: ${args.join(' ')}`);
        assert.deepEqual(fs.readdirSync(c.casa), []);
    }
});

test('514: sem argumentos continua a instalar a stable da raiz, sem chave e sem guardar acesso', () => {
    const c = cenario('stable');
    const r = instalar(c, []);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(chamadas(c).every(l => !/CABECALHO/.test(l)));
    assert.ok(!fs.existsSync(path.join(c.casa, '.config', 'sniper', 'acesso.json')));
});

// R515 (D424): o canal nightly só aceita a chave das nightlies, e o beta nunca a aceita.
test('515: uma nightly que não foi assinada com a chave das nightlies não se instala', () => {
    const c = cenario('nightly');
    const r = instalar(c, ['--chave', CHAVE, '--canal', 'nightly'], { SNIPER_CHAVE_NIGHTLY_PUBLICA: require('node:crypto').generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString() });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /assinatura/);
    assert.ok(!fs.existsSync(path.join(c.casa, 'sniper')));
});

test('515: o canal beta não aceita a chave das nightlies', () => {
    const c = cenario('beta');
    const r = instalar(c, ['--chave', CHAVE], { SNIPER_CHAVE_PUBLICA: require('node:crypto').generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString(), SNIPER_CHAVE_NIGHTLY_PUBLICA: c.chavePublica });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /assinatura/);
});
