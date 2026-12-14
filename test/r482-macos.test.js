'use strict';

/**
 * R482 (D403): o que os testes mostraram ao correr pela primeira vez num Mac (Node 26), na cópia limpa da release.
 * 1. A CLI aberta por um caminho com um atalho (symlink; no macOS o `/tmp` e o `/var` são atalhos para `/private/…`) saía calada com 0:
 *    `principal.js` comparava o caminho do argv com o caminho real do módulo.
 * 2. O universo sintético do mock dependia do algoritmo de ordenação do V8 (`sort(() => r() - 0.5)`): a mesma semente dava universos
 *    diferentes no Node 22 e no Node 26.
 * 3. Os testes que trocam o HOME perdiam os browsers do Playwright quando estes estão na cache por omissão do HOME verdadeiro (o Mac).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { gerarUniverso } = require('../mock/universo');
const { pastaDosBrowsers } = require('./ajudas/browsers');

const RAIZ = path.join(__dirname, '..');

test('R482: a CLI abre por um caminho com um atalho (symlink)', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r482-atalho-'));
    try {
        const atalho = path.join(tmp, 'sniper');
        fs.symlinkSync(RAIZ, atalho, 'dir');
        const r = spawnSync(process.execPath, [path.join(atalho, 'cli', 'src', 'principal.js'), '--version'], { cwd: tmp, encoding: 'utf8', timeout: 20000 });
        assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
        assert.match(r.stdout, /\d+\.\d+\.\d+/);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

test('R482: o universo sintético não depende da ordenação do motor', () => {
    // Uma ordenação diferente (como a de outro V8) não pode mudar o universo de uma semente.
    const original = Array.prototype.sort;
    const antes = JSON.stringify(gerarUniverso(68));
    try {
        // Inverte a ordem em que o comparador é chamado: um sort aleatório por comparador dá outro resultado.
        // eslint-disable-next-line no-extend-native
        Array.prototype.sort = function (/** @type {any} */ cmp) {
            const copia = original.call([...this].reverse(), cmp);
            for (let i = 0; i < copia.length; i++) this[i] = copia[i];
            return this;
        };
        assert.equal(JSON.stringify(gerarUniverso(68)), antes);
    } finally {
        Array.prototype.sort = original;
    }
});

test('R482: a semente 327 (a do D7) dá sempre o mesmo universo (o mesmo no Node 22 e no Node 26)', () => {
    const hash = crypto.createHash('sha256').update(JSON.stringify(gerarUniverso(327))).digest('hex').slice(0, 12);
    assert.equal(hash, HASH_DA_SEMENTE_327);
});

test('R482: os testes que trocam o HOME encontram os browsers do HOME verdadeiro', () => {
    assert.equal(pastaDosBrowsers({ env: { PLAYWRIGHT_BROWSERS_PATH: '/pw' }, plataforma: 'darwin', casa: '/Users/a' }), '/pw');
    assert.equal(pastaDosBrowsers({ env: {}, plataforma: 'darwin', casa: '/Users/a' }), path.join('/Users/a', 'Library', 'Caches', 'ms-playwright'));
    assert.equal(pastaDosBrowsers({ env: {}, plataforma: 'linux', casa: '/home/a' }), path.join('/home/a', '.cache', 'ms-playwright'));
    assert.equal(pastaDosBrowsers({ env: { XDG_CACHE_HOME: '/xdg' }, plataforma: 'linux', casa: '/home/a' }), path.join('/xdg', 'ms-playwright'));
    assert.equal(pastaDosBrowsers({ env: { LOCALAPPDATA: 'C:\\L' }, plataforma: 'win32', casa: 'C:\\U' }), path.join('C:\\L', 'ms-playwright'));
    for (const f of ['beta-d5-ia-contra-o-mock.test.js', 'beta-f4-aluno-novo.test.js']) {
        const texto = fs.readFileSync(path.join(__dirname, f), 'utf8');
        assert.match(texto, /pastaDosBrowsers\(\)/, `${f} tem de passar a pasta dos browsers ao bot`);
    }
});

const HASH_DA_SEMENTE_327 = '9ff1a9623775';
