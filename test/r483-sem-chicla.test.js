'use strict';
// R483 (D404, pedido do dono: «Trabalha diretamente no main. Abandona o chicla por completo e escreve o CLAUDE.md como quiseres»).
// O chicla sai: sem dependência, sem manifesto, sem policy, sem impressões digitais, sem etapas no check. A consistência da ronda
// passa para `test/r479-versao-beta.test.js` e o zip da release para o `git archive` (`test/preparar-release.test.js`).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { seguidosPeloGit } = require('./ajudas/git');
const { etapas } = require('../scripts/check');

const RAIZ = path.join(__dirname, '..');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('R483: o ajudante do git vê o que o git segue (sem isto, os testes «fora do git» passavam sem provar nada)', () => {
    assert.deepEqual(seguidosPeloGit('version.mjs'), ['version.mjs']);
    assert.ok(seguidosPeloGit('test/ajudas').includes('test/ajudas/git.js'));
    assert.deepEqual(seguidosPeloGit('nao-existe-de-todo.txt'), []);
});

test('R483: o chicla não é dependência nem está no lock', () => {
    const pacote = JSON.parse(ler('package.json'));
    assert.equal({ ...pacote.dependencies, ...pacote.devDependencies }.chicla, undefined);
    assert.equal(JSON.parse(ler('package-lock.json')).packages['node_modules/chicla'], undefined);
});

test('R483: os ficheiros do chicla saíram do git e o estado chama-se ESTADO.md', () => {
    for (const f of ['FILES.manifest', 'FILES.baseline.json', 'chicla.policy.json']) assert.deepEqual(seguidosPeloGit(f), [], f);
    assert.deepEqual(seguidosPeloGit('ESTADO.md'), ['ESTADO.md']);
    assert.ok(!seguidosPeloGit('.').some(f => /_PROJECT_STATUS-\d+\.md$/.test(f)), 'sem SNIPER_PROJECT_STATUS-N.md');
    assert.doesNotMatch(ler('version.mjs'), /FINGERPRINT|bump-round/);
    assert.doesNotMatch(ler('CHANGELOG.md').split('\n')[0], /FINGERPRINT/);
});

test('R483: o check já não tem etapas do chicla', () => {
    assert.ok(!etapas().filter(e => !e.nome.startsWith('Sintaxe: ')).some(e => /chicla/i.test(`${e.nome} ${e.args.join(' ')}`)));
});

test('R483: o CLAUDE.md manda trabalhar no main do Mac e usa o ESTADO.md', () => {
    const regras = ler('CLAUDE.md');
    assert.match(regras, /\/Users\/rodrigonascimento\/Documents\/Sniper/);
    assert.match(regras, /git push origin main/);
    assert.match(regras, /ESTADO\.md/);
    assert.doesNotMatch(regras, /bump-round|check-manifest|FILES\.manifest|status-prefix/);
});

// O histórico fica como foi escrito (o CHANGELOG, o ROADMAP, o ESTADO, os arquivos, as auditorias, os planos e os desenhos).
const HISTORICO = [/^CHANGELOG\.md$/, /^ROADMAP\.md$/, /^ESTADO\.md$/, /^docs\/archive\//, /^docs\/AUDIT/, /^docs\/PLANO/, /^docs\/DESIGN/, /^docs\/NOTAS-DE-DESENVOLVIMENTO\.md$/, /^test\/r483-sem-chicla\.test\.js$/, /^test\/claude-inicio\.test\.js$/, /^CLAUDE\.md$/];

test('R483: nenhum ficheiro vivo fala no chicla', () => {
    const achados = seguidosPeloGit('.')
        .filter(f => /\.(?:js|mjs|json|md|sh|yml)$/.test(f) && !/package-lock\.json$/.test(f) && !HISTORICO.some(r => r.test(f)))
        .filter(f => /chicla/i.test(ler(f)));
    assert.deepEqual(achados, []);
});
