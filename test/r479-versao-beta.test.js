const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// R479 (D400, pedido do dono: «dá o novo nome da versão beta»): a beta chama-se `2.1.0-beta.N`, com N a ronda. O número da ronda fica no nome
// porque cada ronda muda a versão (Instructions, item 9) e a versão tem de bater com a ronda (item 7). A release aceita este formato e só este.
const RAIZ = path.join(__dirname, '..');
const { versaoDoApp, verificarTag } = require('../scripts/preparar-release');
const { DO_DONO } = require('../scripts/beta-estavel');

function rondaAtual() {
    const ficheiros = fs.readdirSync(RAIZ).filter(f => /^SNIPER_PROJECT_STATUS-\d+\.md$/.test(f));
    return Math.max(...ficheiros.map(f => Number(/-(\d+)\.md$/.exec(f)?.[1])));
}

test('R479: a APP_VERSION é 2.1.0-beta.<ronda atual>', () => {
    assert.equal(versaoDoApp(RAIZ), `2.1.0-beta.${rondaAtual()}`);
});

test('R479: o ficheiro de estado diz a versão atual na linha «Current version»', () => {
    const estado = fs.readFileSync(path.join(RAIZ, `SNIPER_PROJECT_STATUS-${rondaAtual()}.md`), 'utf8');
    assert.match(estado, new RegExp(`^\\*\\*Current version:\\*\\* v${versaoDoApp(RAIZ).replaceAll('.', '\\.')} \\(round ${rondaAtual()},`, 'm'));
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
