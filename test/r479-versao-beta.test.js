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

// R483 (D404): a ronda atual é a primeira secção do CHANGELOG (até à R482 era o número no nome do ficheiro de estado).
// Estes testes são a verificação de consistência da ronda: a versão, o CHANGELOG e o ESTADO.md dizem a mesma ronda.
const changelog = () => fs.readFileSync(path.join(RAIZ, 'CHANGELOG.md'), 'utf8');
const estado = () => fs.readFileSync(path.join(RAIZ, 'ESTADO.md'), 'utf8');

function rondaAtual() {
    const m = /^## Round (\d+) — .*\(v([^)]+)\)[ \t]*$/m.exec(changelog());
    assert.ok(m, 'o CHANGELOG.md não tem nenhuma secção «## Round N — … (vX)»');
    return Number(m[1]);
}

test('R479: a APP_VERSION é 2.1.0-beta.<ronda atual>', () => {
    assert.equal(versaoDoApp(RAIZ), `2.1.0-beta.${rondaAtual()}`);
});

test('R483: a primeira secção do CHANGELOG é a da versão atual e não há rondas acima dela', () => {
    const m = /^## Round (\d+) — .*\(v([^)]+)\)[ \t]*$/m.exec(changelog());
    assert.equal(m && m[2], versaoDoApp(RAIZ));
    const rondas = [...changelog().matchAll(/^## Round (\d+) /gm)].map(x => Number(x[1]));
    assert.equal(Math.max(...rondas), rondaAtual());
});

test('R479: o ESTADO.md diz a versão atual na linha «Current version»', () => {
    assert.match(estado(), new RegExp(`^\\*\\*Current version:\\*\\* v${versaoDoApp(RAIZ).replaceAll('.', '\\.')} \\(round ${rondaAtual()}\\b`, 'm'));
});

test('R483: a primeira entrada «Last updated» do ESTADO.md é a da ronda atual', () => {
    const m = /^\*\*Last updated \(round (\d+)\):\*\*/m.exec(estado());
    assert.equal(Number(m && m[1]), rondaAtual());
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
