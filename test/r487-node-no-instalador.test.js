const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { instalarComando } = require('../scripts/instalar-comando.js');

// R487 (D407, pedido do dono: o comando de instalação traz também o Node). Sem um Node 22 ou superior no PATH, o `instalar.sh`
// descarrega o Node LTS oficial de nodejs.org para `~/.local/share/sniper/node-<versão>-<so>-<arq>`, confere o SHASUMS256 ANTES de
// extrair, e usa-o; o comando `sniper` passa a usar esse Node. Com um Node bom no PATH não descarrega nada. Aqui corre contra um
// nodejs.org falso em `file://`, sem rede.
const RAIZ = path.join(__dirname, '..');
const SCRIPT = path.join(RAIZ, 'instalar.sh');
const VERSAO = '2.1.0-beta.487';
const TAG = `v${VERSAO}`;
const NOME = `sniper-v${VERSAO}.zip`;
const LTS = 'v26.9.9';
const SO = process.platform === 'darwin' ? 'darwin' : 'linux';
const ARQ = process.arch === 'arm64' ? 'arm64' : 'x64';
const PASTA_NODE = `node-${LTS}-${SO}-${ARQ}`;

const temp = (/** @type {string} */ nome) => fs.mkdtempSync(path.join(os.tmpdir(), `sniper-r487-${nome}-`));
const sha = (/** @type {string} */ ficheiro) => crypto.createHash('sha256').update(fs.readFileSync(ficheiro)).digest('hex');

/**
 * A release do Sniper e um nodejs.org falsos, servidos por `file://`.
 * @param {{ shaDoNodeErrado?: boolean, versaoQueONodeDiz?: string, indice?: string }} [opcoes]
 */
function cenario({ shaDoNodeErrado = false, versaoQueONodeDiz = LTS, indice } = {}) {
    const base = temp('base');
    const conteudo = path.join(base, 'conteudo');
    fs.mkdirSync(conteudo);
    fs.writeFileSync(path.join(conteudo, 'version.mjs'), `export const APP_VERSION = "${VERSAO}";\n`);
    fs.mkdirSync(path.join(conteudo, 'scripts'));
    fs.writeFileSync(path.join(conteudo, 'scripts', 'instalar-comando.js'), '// o instalar.sh corre-o com o node do PATH; o node falso só diz a versão\n');
    const pastaTag = path.join(base, 'download', TAG);
    fs.mkdirSync(pastaTag, { recursive: true });
    const zip = path.join(pastaTag, NOME);
    assert.equal(spawnSync('zip', ['-q', '-r', zip, '.'], { cwd: conteudo }).status, 0, 'zip');
    fs.writeFileSync(`${zip}.sha256`, `${sha(zip)}  ${NOME}\n`);
    fs.writeFileSync(path.join(base, 'releases.json'), JSON.stringify([{ tag_name: TAG, prerelease: true }]));

    const dist = path.join(base, 'dist');
    const obra = path.join(base, 'obra', PASTA_NODE, 'bin');
    fs.mkdirSync(obra, { recursive: true });
    fs.writeFileSync(path.join(obra, 'node'), `#!/bin/sh\necho ${versaoQueONodeDiz}\n`, { mode: 0o755 });
    fs.mkdirSync(path.join(dist, LTS), { recursive: true });
    const tarball = path.join(dist, LTS, `${PASTA_NODE}.tar.gz`);
    assert.equal(spawnSync('tar', ['-czf', tarball, '-C', path.join(base, 'obra'), PASTA_NODE]).status, 0, 'tar');
    const hash = shaDoNodeErrado ? '0'.repeat(64) : sha(tarball);
    fs.writeFileSync(path.join(dist, LTS, 'SHASUMS256.txt'), `${'1'.repeat(64)}  node-${LTS}-aix-ppc64.tar.gz\n${hash}  ${PASTA_NODE}.tar.gz\n`);
    fs.writeFileSync(path.join(dist, 'index.json'), indice ?? [
        '[',
        '{"version":"v27.0.0","date":"2026-12-01","files":["osx-arm64-tar"],"npm":"12.0.0","lts":false,"security":false},',
        `{"version":"${LTS}","date":"2026-11-01","files":["osx-arm64-tar"],"npm":"11.0.0","lts":"Krypton","security":false},`,
        '{"version":"v24.0.0","date":"2026-10-01","files":["osx-arm64-tar"],"npm":"11.0.0","lts":"Jod","security":false}',
        ']'
    ].join('\n'));
    return { base, casa: temp('casa') };
}

/** Um `node` falso, para fingir a versão instalada. */
function nodeFalso(/** @type {string} */ versao) {
    const pasta = temp('node');
    fs.writeFileSync(path.join(pasta, 'node'), `#!/bin/sh\necho ${versao}\n`, { mode: 0o755 });
    return pasta;
}

function instalar(/** @type {{ base: string, casa: string }} */ { base, casa }, { caminho = `${nodeFalso('v20.11.1')}:${process.env.PATH}`, dist = `file://${base}/dist` } = {}) {
    return spawnSync('bash', [SCRIPT], {
        encoding: 'utf8',
        env: {
            PATH: caminho, HOME: casa,
            SNIPER_API_URL: `file://${base}/releases.json`,
            SNIPER_DOWNLOAD_URL: `file://${base}/download`,
            SNIPER_NODE_DIST: dist,
            SNIPER_SEM_DEPENDENCIAS: '1'
        }
    });
}

const pastaDoNode = (/** @type {string} */ casa) => path.join(casa, '.local', 'share', 'sniper', PASTA_NODE);

test('487: sem Node 22 no PATH, descarrega o Node LTS mais recente para ~/.local/share/sniper, confere o sha256 e instala o Sniper', () => {
    const c = cenario();
    const r = instalar(c);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(spawnSync(path.join(pastaDoNode(c.casa), 'bin', 'node'), { encoding: 'utf8' }).stdout.trim(), LTS, 'o LTS, não o v27 nem o v24');
    assert.match(r.stdout, /sha256 do Node\.js conferido/);
    assert.match(r.stdout, new RegExp(`Node\\.js ${LTS.replaceAll('.', '\\.')} instalado em`));
    assert.ok(fs.existsSync(path.join(c.casa, 'Sniper', 'version.mjs')));
    assert.ok(r.stdout.split('\n').includes(LTS), 'o resto da instalação (o comando sniper) corre com o Node descarregado, não com o v20');
});

test('487: sem nenhum Node no PATH, faz o mesmo', (t) => {
    if (['/usr/bin/node', '/bin/node'].some(f => fs.existsSync(f))) return t.skip('há um node em /usr/bin ou /bin');
    const c = cenario();
    const r = instalar(c, { caminho: '/usr/bin:/bin' });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(path.join(pastaDoNode(c.casa), 'bin', 'node')));
});

test('487: com um Node 22 ou superior no PATH não descarrega nada', () => {
    for (const versao of ['v22.0.0', 'v24.1.0']) {
        const c = cenario();
        const r = instalar(c, { caminho: `${nodeFalso(versao)}:${process.env.PATH}`, dist: `file://${c.base}/nao-existe` });
        assert.equal(r.status, 0, r.stderr);
        assert.ok(!fs.existsSync(path.join(c.casa, '.local', 'share', 'sniper')), versao);
        assert.doesNotMatch(r.stdout, /Node\.js .* instalado/);
    }
});

test('487: com o sha256 do Node errado não extrai nada: nem o Node nem o Sniper', () => {
    const c = cenario({ shaDoNodeErrado: true });
    const r = instalar(c);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /sha256 do Node\.js/);
    assert.ok(!fs.existsSync(path.join(c.casa, '.local', 'share', 'sniper', PASTA_NODE)));
    assert.ok(!fs.existsSync(path.join(c.casa, 'Sniper')));
});

test('487: um Node descarregado que não é 22 ou superior não se usa', () => {
    const c = cenario({ versaoQueONodeDiz: 'v20.0.0' });
    const r = instalar(c);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /nodejs\.org/);
    assert.ok(!fs.existsSync(path.join(c.casa, 'Sniper')));
});

test('487: sem uma versão LTS 22 ou superior na lista do nodejs.org, para e diz onde instalar à mão', () => {
    for (const indice of ['[\n{"version":"v27.0.0","lts":false},\n]', '[\n{"version":"v20.9.0","lts":"Iron"},\n]']) {
        const c = cenario({ indice });
        const r = instalar(c);
        assert.notEqual(r.status, 0, indice);
        assert.match(r.stderr, /não encontrei uma versão LTS do Node\.js em nodejs\.org\. Instala o Node\.js 22/, indice);
        assert.ok(!fs.existsSync(path.join(c.casa, 'Sniper')), indice);
    }
});

test('487: um Node já descarregado antes reaproveita-se, sem ir ao nodejs.org', () => {
    const c = cenario();
    assert.equal(instalar(c).status, 0);
    fs.renameSync(path.join(c.casa, 'Sniper'), path.join(c.casa, 'Sniper-antigo'));
    const r = instalar(c, { dist: `file://${c.base}/nao-existe` });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Uso o Node\.js já descarregado/);
});

test('487: o comando sniper usa o Node do Sniper quando foi esse que o instalou; senão, o node do PATH', () => {
    const casa = temp('casa-lancador');
    const bin = path.join(casa, '.local', 'share', 'sniper', PASTA_NODE, 'bin');
    fs.mkdirSync(bin, { recursive: true });
    fs.writeFileSync(path.join(bin, 'node'), '#!/bin/sh\necho "node do Sniper: $*"\n', { mode: 0o755 });
    const env = { PATH: path.join(casa, '.local', 'bin'), SHELL: '/bin/zsh' };
    const r = instalarComando({ raiz: '/x/Sniper', casa, env, plataforma: 'darwin', node: path.join(bin, 'node') });
    const corrida = spawnSync(/** @type {string} */ (r.lancador), ['--version'], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin' } });
    assert.equal(corrida.stdout.trim(), 'node do Sniper: /x/Sniper/cli/src/principal.js --version');

    const outra = temp('casa-lancador');
    const r2 = instalarComando({ raiz: '/x/Sniper', casa: outra, env: { PATH: path.join(outra, '.local', 'bin'), SHELL: '/bin/zsh' }, plataforma: 'darwin', node: '/opt/homebrew/bin/node' });
    const texto = fs.readFileSync(/** @type {string} */ (r2.lancador), 'utf8');
    assert.doesNotMatch(texto, /PATH=/);
    assert.match(texto, /^exec node '\/x\/Sniper\/cli\/src\/principal\.js' "\$@"$/m);
});

test('487: o Node só vem do nodejs.org (com SNIPER_NODE_DIST só para os testes) e em .tar.gz, que o tar do macOS abre', () => {
    const fonte = fs.readFileSync(SCRIPT, 'utf8');
    assert.match(fonte, /^NODE_DIST="\$\{SNIPER_NODE_DIST:-https:\/\/nodejs\.org\/dist\}"$/m);
    assert.match(fonte, /\.tar\.gz/);
    assert.match(fonte, /SHASUMS256\.txt/);
});
