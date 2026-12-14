'use strict';
// Beta, fase A (decisão 19, U1 da auditoria da R440): quem segue o README (`npm install` na raiz) tem de conseguir abrir a CLI.
// A raiz instala também as dependências da `cli/` (postinstall), e, se mesmo assim faltarem, a CLI diz em português o que fazer,
// sem rasto de pilha.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');

test('A1: o npm install da raiz instala também as dependências da cli/', () => {
    const pacote = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
    const pos = pacote.scripts && pacote.scripts.postinstall;
    assert.ok(pos, 'falta o script postinstall na raiz');
    assert.match(pos, /npm\s+--prefix\s+cli\s+ci\b/, 'o postinstall tem de instalar a cli/ a partir do lockfile');
});

test('A1: sem as dependências da cli/, a CLI explica em português e sai com 1, sem rasto de pilha', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-a1-'));
    try {
        fs.cpSync(path.join(RAIZ, 'cli', 'src'), path.join(tmp, 'cli', 'src'), { recursive: true });
        fs.copyFileSync(path.join(RAIZ, 'cli', 'package.json'), path.join(tmp, 'cli', 'package.json'));
        fs.copyFileSync(path.join(RAIZ, 'version.mjs'), path.join(tmp, 'version.mjs'));
        fs.copyFileSync(path.join(RAIZ, 'package.json'), path.join(tmp, 'package.json'));
        const r = spawnSync(process.execPath, [path.join(tmp, 'cli', 'src', 'principal.js'), '--texto'], { cwd: tmp, encoding: 'utf8', timeout: 20000 });
        const saida = `${r.stdout}${r.stderr}`;
        assert.equal(r.status, 1, saida);
        assert.match(saida, /npm install/);
        assert.match(saida, /CLI/);
        assert.doesNotMatch(saida, /ERR_MODULE_NOT_FOUND|at \S+ \(|node:internal/, 'não deve mostrar o erro técnico');
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});
