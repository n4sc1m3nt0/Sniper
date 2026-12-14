const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

// R480 (D401, pedido do dono: «garante que o meu colega tem o mínimo de trabalho possível»): `instalar.sh` instala a beta com um só comando.
// Descarrega o zip da release, confere o sha256 ANTES de extrair, extrai para uma pasta nova (nunca escreve por cima de uma que exista),
// instala as dependências e abre a CLI. Aqui corre contra uma release falsa em `file://`, sem rede, sem npm e sem abrir a CLI.
const RAIZ = path.join(__dirname, '..');
const SCRIPT = path.join(RAIZ, 'instalar.sh');
const VERSAO = '2.1.0-beta.480';
const TAG = `v${VERSAO}`;
const NOME = `sniper-v${VERSAO}.zip`;

/** Uma release falsa: a lista da API, o zip e o .sha256, numa pasta servida por `file://`. */
function releaseFalsa({ shaErrado = false } = {}) {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r480-'));
    const conteudo = path.join(base, 'conteudo');
    fs.mkdirSync(conteudo);
    fs.writeFileSync(path.join(conteudo, 'version.mjs'), `export const APP_VERSION = "${VERSAO}";\n`);
    fs.writeFileSync(path.join(conteudo, 'package.json'), '{"name":"sniper","version":"2.0.0"}\n');
    const pastaTag = path.join(base, 'download', TAG);
    fs.mkdirSync(pastaTag, { recursive: true });
    const zip = path.join(pastaTag, NOME);
    const r = spawnSync('zip', ['-q', '-r', zip, '.'], { cwd: conteudo });
    assert.equal(r.status, 0, 'zip');
    const hash = shaErrado ? '0'.repeat(64) : crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
    fs.writeFileSync(`${zip}.sha256`, `${hash}  ${NOME}\n`);
    fs.writeFileSync(path.join(base, 'releases.json'), JSON.stringify([{ tag_name: TAG, prerelease: true }, { tag_name: 'v2.0.1' }], null, 2));
    return { base, casa: fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r480-casa-')) };
}

/** Um `node` falso, para fingir a versão instalada. */
function nodeFalso(versao) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r480-node-'));
    fs.writeFileSync(path.join(pasta, 'node'), `#!/bin/sh\necho ${versao}\n`, { mode: 0o755 });
    return pasta;
}

function instalar({ base, casa }, { env = {}, path: caminho = process.env.PATH } = {}) {
    return spawnSync('bash', [SCRIPT], {
        encoding: 'utf8',
        env: {
            PATH: caminho, HOME: casa,
            SNIPER_API_URL: `file://${base}/releases.json`,
            SNIPER_DOWNLOAD_URL: `file://${base}/download`,
            SNIPER_SEM_DEPENDENCIAS: '1',
            ...env
        }
    });
}

test('480: o instalar.sh existe na raiz, é bash e sai ao primeiro erro', () => {
    const fonte = fs.readFileSync(SCRIPT, 'utf8');
    assert.match(fonte, /^#!\/usr\/bin\/env bash\n/);
    assert.match(fonte, /\nset -euo pipefail\n/);
});

test('480: instala a release mais recente (pré-releases incluídas) em ~/Sniper, com o sha256 conferido', () => {
    const rel = releaseFalsa();
    const r = instalar(rel);
    assert.equal(r.status, 0, r.stderr);
    const destino = path.join(rel.casa, 'Sniper');
    assert.match(fs.readFileSync(path.join(destino, 'version.mjs'), 'utf8'), /2\.1\.0-beta\.480/);
    assert.match(r.stdout, /sha256 conferido/);
    assert.match(r.stdout, new RegExp(`Sniper ${VERSAO.replaceAll('.', '\\.')} instalado em`));
});

test('480: SNIPER_VERSAO escolhe a versão sem perguntar à API', () => {
    const rel = releaseFalsa();
    fs.rmSync(path.join(rel.base, 'releases.json'));
    const r = instalar(rel, { env: { SNIPER_VERSAO: VERSAO } });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(path.join(rel.casa, 'Sniper', 'version.mjs')));
});

test('480: com o sha256 errado não extrai nada e diz porquê', () => {
    const rel = releaseFalsa({ shaErrado: true });
    const r = instalar(rel);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /sha256/);
    assert.deepEqual(fs.readdirSync(rel.casa), [], 'nenhuma pasta criada');
});

test('480: nunca escreve por cima de uma pasta que já existe: usa ~/Sniper-<versão>, e sem essa também livre, para', () => {
    const rel = releaseFalsa();
    const antiga = path.join(rel.casa, 'Sniper');
    fs.mkdirSync(antiga);
    fs.writeFileSync(path.join(antiga, 'config.json'), 'meu');
    const r = instalar(rel);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(fs.readFileSync(path.join(antiga, 'config.json'), 'utf8'), 'meu');
    assert.ok(fs.existsSync(path.join(rel.casa, `Sniper-${VERSAO}`, 'version.mjs')));
    const outra = instalar(rel);
    assert.notEqual(outra.status, 0);
    assert.match(outra.stderr, /já existe/);
});

test('480: sem Node 22 ou superior e sem chegar ao nodejs.org, diz onde o instalar e não descarrega nada (R487: com rede, descarrega-o)', () => {
    for (const versao of ['v18.19.0', 'v20.11.1']) {
        const rel = releaseFalsa();
        const r = instalar(rel, { path: `${nodeFalso(versao)}:${process.env.PATH}`, env: { SNIPER_NODE_DIST: `file://${rel.base}/sem-nodejs` } });
        assert.notEqual(r.status, 0, versao);
        assert.match(r.stderr, /nodejs\.org/);
        assert.deepEqual(fs.readdirSync(rel.casa), [], versao);
    }
    const rel = releaseFalsa();
    assert.equal(instalar(rel, { path: `${nodeFalso('v24.1.0')}:${process.env.PATH}` }).status, 0, 'Node 24 serve');
});

test('480: sem dependências pedidas, diz como abrir a CLI; com elas, instala o Chromium e abre a CLI pelo terminal', () => {
    const rel = releaseFalsa();
    const r = instalar(rel);
    assert.match(r.stdout, /npm run cli/);
    const fonte = fs.readFileSync(SCRIPT, 'utf8');
    assert.match(fonte, /npm install/);
    assert.match(fonte, /npx playwright install chromium/);
    assert.match(fonte, /npm run cli < \/dev\/tty/);
});

test('480: só descarrega do repositório do projeto no GitHub', () => {
    const fonte = fs.readFileSync(SCRIPT, 'utf8');
    assert.match(fonte, /^REPO="n4sc1m3nt0\/Sniper"$/m);
    const PERMITIDOS = ['https://api.github.com/repos/${REPO}/', 'https://github.com/${REPO}/releases/download', 'https://raw.githubusercontent.com/n4sc1m3nt0/Sniper/', 'https://nodejs.org'];
    const fecha = (/** @type {string} */ u) => (u.split('}').length > u.split('{').length ? u.slice(0, -1) : u); // o «}» final do ${VAR:-…}
    const urls = [...fonte.matchAll(/https:\/\/[^\s"']+/g)].map(m => fecha(m[0]));
    assert.ok(urls.length >= 3);
    for (const url of urls) assert.ok(PERMITIDOS.some(p => url.startsWith(p)), url);
});

test('480: um zip que falha a meio da extração não deixa pasta a meio', () => {
    const rel = releaseFalsa();
    const zip = path.join(rel.base, 'download', TAG, NOME);
    const conteudo = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r480-partido-'));
    fs.writeFileSync(path.join(conteudo, 'a-primeiro.txt'), 'primeiro\n');
    fs.writeFileSync(path.join(conteudo, 'b-segundo.txt'), `MARCA${'x'.repeat(2000)}\n`);
    fs.rmSync(zip);
    assert.equal(spawnSync('zip', ['-q', '-0', zip, 'a-primeiro.txt', 'b-segundo.txt'], { cwd: conteudo }).status, 0);
    const bytes = fs.readFileSync(zip);
    const marca = bytes.indexOf('MARCA');
    assert.ok(marca > 0);
    bytes.write('ESTRAGADO', marca + 100); // os dados do 2.º ficheiro deixam de bater com o CRC: o 1.º extrai-se, o 2.º falha
    fs.writeFileSync(zip, bytes);
    fs.writeFileSync(`${zip}.sha256`, `${crypto.createHash('sha256').update(bytes).digest('hex')}  ${NOME}\n`);
    const r = instalar(rel);
    assert.notEqual(r.status, 0);
    assert.deepEqual(fs.readdirSync(rel.casa), [], 'nenhuma pasta a meio');
});

test('480: o README dá o comando de uma linha, com o URL do instalar.sh no repositório', () => {
    const readme = fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8');
    assert.ok(readme.includes('curl -fsSL https://raw.githubusercontent.com/n4sc1m3nt0/Sniper/main/instalar.sh | bash'));
});
