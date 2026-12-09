'use strict';
// C5.4a (AN-M1, auditoria da R369): o `auth.json` guarda cookies de sessão e saía com o modo da máscara (644) porque o Playwright
// o escreve com `storageState({ path })`. Um só ajudante escreve ficheiros privados: temporário 0600, `fsync`, `rename`, `fsync` da pasta.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { escreverPrivado, guardarSessao } = require('../src/escritaPrivada');

const modo = (/** @type {string} */ f) => fs.statSync(f).mode & 0o777;
/** @template T @param {() => T} fn @returns {T} */
function comMascara(fn) {
    const antes = process.umask(0o022);
    try { return fn(); } finally { process.umask(antes); }
}
const pastaTemp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-privado-'));

test('escreverPrivado cria o ficheiro a 0600 mesmo com a máscara 022 e não deixa temporários', () => {
    const pasta = pastaTemp();
    try {
        const f = path.join(pasta, 'x.json');
        comMascara(() => escreverPrivado(f, '{"a":1}'));
        assert.equal(fs.readFileSync(f, 'utf8'), '{"a":1}');
        assert.equal(modo(f).toString(8), '600');
        assert.deepEqual(fs.readdirSync(pasta), ['x.json']);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('escreverPrivado fecha um ficheiro que já existia a 644 (o auth.json das corridas antigas)', () => {
    const pasta = pastaTemp();
    try {
        const f = path.join(pasta, 'auth.json');
        fs.writeFileSync(f, 'velho', { mode: 0o644 });
        fs.chmodSync(f, 0o644);
        comMascara(() => escreverPrivado(f, 'novo'));
        assert.equal(fs.readFileSync(f, 'utf8'), 'novo');
        assert.equal(modo(f).toString(8), '600');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('escreverPrivado limpa o temporário e deixa o destino como estava se a escrita falhar', () => {
    const pasta = pastaTemp();
    try {
        const f = path.join(pasta, 'sub-que-nao-existe', 'x.json');
        assert.throws(() => escreverPrivado(f, 'x'));
        assert.deepEqual(fs.readdirSync(pasta), []);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('guardarSessao pede o estado ao contexto SEM `path` (é o Playwright que escrevia a 644) e grava-o a 0600', async () => {
    const pasta = pastaTemp();
    try {
        const f = path.join(pasta, 'auth.json');
        const estado = { cookies: [{ name: 'sid', value: 'segredo-ficticio' }], origins: [] };
        /** @type {any[]} */ const chamadas = [];
        const contexto = { storageState: async (/** @type {any[]} */ ...args) => { chamadas.push(args); return estado; } };
        await comMascara(() => guardarSessao(/** @type {any} */ (contexto), f));
        assert.deepEqual(chamadas, [[]], 'storageState() sem argumentos: nada de { path }');
        assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')), estado);
        assert.equal(modo(f).toString(8), '600');
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('inscrever.js guarda a sessão pelo ajudante e já não chama storageState({ path })', () => {
    const texto = fs.readFileSync(path.join(__dirname, '..', 'src', 'inscrever.js'), 'utf8');
    assert.doesNotMatch(texto, /storageState\(\s*\{\s*path/);
    assert.match(texto, /guardarSessao\(context\)/);
});

test('só estes ficheiros ainda chamam storageState({ path }): a C5.4a-2 esvazia a lista, e nenhum ficheiro novo entra', () => {
    const src = path.join(__dirname, '..', 'src');
    const encontrados = fs.readdirSync(src).filter(n => n.endsWith('.js') && /storageState\(\s*\{\s*path/.test(fs.readFileSync(path.join(src, n), 'utf8'))).sort();
    assert.deepEqual(encontrados, ['capturar.js', 'exportarPagina.js', 'listarTurmas.js', 'testarFluxoSemelhante.js', 'verificar.js']);
});
