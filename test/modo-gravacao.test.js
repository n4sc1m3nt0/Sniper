'use strict';
// Ronda 26 (D28): o bot SIMULA por omissão. Só grava a sério com `DRY_RUN=false` escrito.
// Antes, sem a variável, o bot gravava a sério (só `DRY_RUN=true` simulava).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const modoDeGravacao = valor => require('../src/modo').modoDeGravacao(valor);

const RAIZ = path.join(__dirname, '..');

test('sem a variável: simula e avisa', () => {
    for (const v of [undefined, '', '   ']) {
        const m = modoDeGravacao(v);
        assert.equal(m.simular, true);
        assert.equal(m.explicito, false);
        assert.match(/** @type {string} */ (m.aviso), /DRY_RUN=false/);
    }
});

test('`true` simula sem aviso; `false` grava sem aviso (com espaços e maiúsculas também)', () => {
    for (const v of ['true', 'TRUE', ' true ']) assert.deepEqual(modoDeGravacao(v), { simular: true, explicito: true, aviso: null });
    for (const v of ['false', 'False', ' FALSE ']) assert.deepEqual(modoDeGravacao(v), { simular: false, explicito: true, aviso: null });
});

test('qualquer outro valor simula e avisa (nunca grava por engano)', () => {
    for (const v of ['0', 'no', 'não', 'off', 'falso', 'fals', 'false;', 'sim']) {
        const m = modoDeGravacao(v);
        assert.equal(m.simular, true, `«${v}» não pode gravar`);
        assert.equal(m.explicito, false);
        assert.match(/** @type {string} */ (m.aviso), /não reconhecido|DRY_RUN=false/);
    }
});

// O que conta é o clique: corre `clicarConfirmar` num processo próprio, com uma página falsa, para cada valor.
function cliqueComDryRun(valor) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'modo-'));
    const script = `
        const { clicarConfirmar } = require(${JSON.stringify(path.join(RAIZ, 'src', 'inscrever.js'))});
        let clicou = false;
        const botao = { first: () => ({ scrollIntoViewIfNeeded: async () => {}, click: async () => { clicou = true; } }), count: async () => 1, or() { return botao; } };
        const page = { locator: () => botao, getByRole: () => botao, url: () => 'x', waitForLoadState: async () => {} };
        clicarConfirmar(page, () => {}).then(() => console.log(JSON.stringify({ clicou })));
    `;
    const env = { ...process.env };
    delete env.DRY_RUN;
    if (valor !== undefined) env.DRY_RUN = valor;
    const r = spawnSync(process.execPath, ['-e', script], { cwd: pasta, env, encoding: 'utf8' });
    fs.rmSync(pasta, { recursive: true, force: true });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(/** @type {string} */ (r.stdout.trim().split('\n').pop())).clicou;
}

test('o clique em «Gravar»: sem DRY_RUN não clica', () => { assert.equal(cliqueComDryRun(undefined), false); });
test('o clique em «Gravar»: DRY_RUN=true não clica', () => { assert.equal(cliqueComDryRun('true'), false); });
test('o clique em «Gravar»: valor estranho não clica', () => { assert.equal(cliqueComDryRun('0'), false); });
test('o clique em «Gravar»: DRY_RUN=false clica (só uma página falsa, nunca o site real)', () => { assert.equal(cliqueComDryRun('false'), true); });

test('o arranque diz o modo no registo e no push, e avisa quando o modo é por omissão', () => {
    const fonte = fs.readFileSync(path.join(RAIZ, 'src', 'inscrever.js'), 'utf8');
    const main = fonte.slice(fonte.indexOf('async function main('));
    assert.match(fonte, /modoDeGravacao\(process\.env\.DRY_RUN\)/);
    assert.match(main, /if \(MODO\.aviso\) log\(`AVISO: \$\{MODO\.aviso\}`\)/, 'o aviso vai para o registo');
    assert.match(main, /enviarPushSemAguardar\(config, 'sniper: execução iniciada'[^\n]*MODO\.aviso/, 'e para o push');
    assert.match(main, /SIMULAÇÃO/);
    assert.match(main, /GRAVAÇÃO REAL/);
});
