const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { contar } = require('../src/plural');

const RAIZ = path.join(__dirname, '..');

test('560: uma contagem escreve-se como se diz', () => {
    assert.deepEqual([contar(0, 'falha'), contar(1, 'falha'), contar(2, 'falha')], ['0 falhas', '1 falha', '2 falhas']);
    assert.equal(contar(3, 'alteração', 'alterações'), '3 alterações');
});

test('560: nenhum texto do sniper escreve «UC(s)»', () => {
    const ficheiros = execFileSync('git', ['ls-files', 'src', 'cli/src'], { cwd: RAIZ, encoding: 'utf8' }).split('\n').filter(f => f.endsWith('.js') && fs.existsSync(path.join(RAIZ, f)));
    const maus = ficheiros.flatMap(f => fs.readFileSync(path.join(RAIZ, f), 'utf8').split('\n').map((l, i) => ({ onde: `${f}:${i + 1}`, l }))
        .filter(({ l }) => /\$\{[^}]*\} [\p{L} ]+\((?:s|es|ões)\)/u.test(l)).map(x => x.onde));
    assert.deepEqual(maus, []);
});
