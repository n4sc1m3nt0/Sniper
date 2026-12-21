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

// R530 (regra nova do dono: «Não mudámos código no sniper não há razão para publicar nada»): uma ronda que só mexe no site ou na
// documentação não muda a versão; a secção dela no CHANGELOG diz «(só o site)» em vez de «(vX)». A versão é a da ronda mais recente
// que a mudou, e acima dela só pode haver rondas «(só o site)».
/** As secções do CHANGELOG, de cima para baixo: a ronda e a versão (null numa ronda só do site). @param {string} texto */
function seccoes(texto) {
    return [...texto.matchAll(/^## Round (\d+) — .*?(?:\(v([^)]+)\)|\((só o site)\))[ \t]*$/gm)].map(m => ({ ronda: Number(m[1]), versao: m[2] ?? null }));
}
/** A ronda da versão atual: a primeira secção com «(vX)», sem nada acima dela além de rondas só do site. @param {string} texto */
function rondaDaVersao(texto) {
    const s = seccoes(texto);
    const i = s.findIndex(x => x.versao);
    assert.ok(i >= 0, 'o CHANGELOG.md não tem nenhuma secção «## Round N — … (vX)»');
    const todas = [...texto.matchAll(/^## Round (\d+) /gm)].length;
    assert.equal(s.length, todas, 'cada secção «## Round N» acaba em «(vX)» ou em «(só o site)»');
    return { ronda: s[i].ronda, versao: s[i].versao, maisRecente: s[0].ronda };
}
const rondaAtual = () => rondaDaVersao(changelog()).maisRecente;

test('R479: a APP_VERSION é 2.1.0-beta.<ronda da versão>', () => {
    const { ronda, versao } = rondaDaVersao(changelog());
    assert.equal(versaoDoApp(RAIZ), `2.1.0-beta.${ronda}`);
    assert.equal(versao, versaoDoApp(RAIZ));
});

test('R530: uma ronda só do site fica acima da versão sem a mudar; nunca uma com versão mais antiga por cima', () => {
    const t = '## Round 12 — o site novo (só o site)\n\n## Round 11 — outra coisa (v2.1.0-beta.11)\n\n## Round 10 — x (v2.1.0-beta.10)\n';
    assert.deepEqual(rondaDaVersao(t), { ronda: 11, versao: '2.1.0-beta.11', maisRecente: 12 });
    assert.throws(() => rondaDaVersao('## Round 12 — sem nada\n\n## Round 11 — x (v2.1.0-beta.11)\n'), /acaba em/);
    assert.throws(() => rondaDaVersao('## Round 12 — o site (só o site)\n'), /nenhuma secção/);
});

test('R483: as rondas do CHANGELOG estão por ordem, a mais recente em cima', () => {
    const rondas = [...changelog().matchAll(/^## Round (\d+) /gm)].map(x => Number(x[1]));
    assert.equal(Math.max(...rondas), rondas[0]);
});

test('R479: o ESTADO.md diz a versão atual na linha «Current version»', () => {
    const { ronda } = rondaDaVersao(changelog());
    assert.match(estado(), new RegExp(`^\\*\\*Current version:\\*\\* v${versaoDoApp(RAIZ).replaceAll('.', '\\.')} \\(round ${ronda}\\b`, 'm'));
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
