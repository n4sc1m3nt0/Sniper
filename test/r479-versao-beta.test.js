const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// D400 e D550: a beta chama-se `2.1.0-beta.N`, com N a subir um em cada release. A release aceita este formato e só este.
const RAIZ = path.join(__dirname, '..');
const { versaoDoApp, verificarTag } = require('../scripts/preparar-release');
const { DO_DONO } = require('../scripts/beta-estavel');

// D550: a versão muda só nas releases. A do version.mjs é a da primeira secção publicada do CHANGELOG e a do ESTADO.md.
test('a versão atual é a da primeira secção publicada do CHANGELOG e a do ESTADO.md', () => {
    const versao = versaoDoApp(RAIZ);
    const primeira = /^## .*\(v([^)]+)\)[ \t]*$/m.exec(fs.readFileSync(path.join(RAIZ, 'CHANGELOG.md'), 'utf8'));
    assert.equal(primeira?.[1], versao);
    assert.ok(fs.readFileSync(path.join(RAIZ, 'ESTADO.md'), 'utf8').includes(`**Versão:** v${versao}`));
});

test('R479: a release aceita 2.1.0-beta.N e recusa outros sufixos', () => {
    const versaoEm = (/** @type {string} */ v) => {
        const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r479-'));
        fs.writeFileSync(path.join(pasta, 'version.mjs'), `export const APP_VERSION = "${v}";\n`);
        return () => versaoDoApp(pasta);
    };
    assert.equal(versaoEm('2.1.0-beta.479')(), '2.1.0-beta.479');
    assert.equal(versaoEm('2.0.478')(), '2.0.478');
    for (const mal of ['2.1.0-beta', '2.1.0-rc.1', '2.1.0-beta.x', '2.1.0-beta.479.1', '2.1.0beta.479']) assert.throws(versaoEm(mal), /APP_VERSION/, mal);
    assert.equal(verificarTag('v2.1.0-beta.479', '2.1.0-beta.479'), '2.1.0-beta.479');
    assert.throws(() => verificarTag('v2.1.0-beta', '2.1.0-beta.479'), /tag/i);
});

test('R479: o nome da versão da beta já não é tarefa do dono no critério de beta estável', () => {
    assert.ok(!DO_DONO.some(d => /nome da versão/.test(d)));
});
