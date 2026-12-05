const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pastaDosRetratos, guardarRetrato, lerUltimoRetrato } = require('../src/retratosGuardados');

const RAIZ = path.join(__dirname, '..');

/** C5.1c (N6): os retratos seguem o perfil e a raiz do projeto, não a pasta de onde se corre. */
test('N6: sem perfil, a pasta é <raiz>/retratos/padrao; com perfil, <raiz>/retratos/<perfil>', () => {
    assert.equal(pastaDosRetratos({}, '/r'), path.join('/r', 'retratos', 'padrao'));
    assert.equal(pastaDosRetratos({ INFORESTUDANTE_PERFIL: '  ' }, '/r'), path.join('/r', 'retratos', 'padrao'));
    assert.equal(pastaDosRetratos({ INFORESTUDANTE_PERFIL: '2s-lei' }, '/r'), path.join('/r', 'retratos', '2s-lei'));
});

test('N6: um perfil com caminhos ou pontos é recusado (não escapa de retratos/)', () => {
    for (const mau of ['../fora', 'a/b', '.', '..', 'a.b']) {
        assert.throws(() => pastaDosRetratos({ INFORESTUDANTE_PERFIL: mau }, '/r'), /INFORESTUDANTE_PERFIL inválido/, mau);
    }
});

test('N6: por omissão a pasta é a da raiz do projeto, venha-se de onde se vier', () => {
    const antes = process.cwd();
    const outra = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-cwd-'));
    try {
        process.chdir(outra);
        assert.equal(pastaDosRetratos({}), path.join(RAIZ, 'retratos', 'padrao'));
    } finally { process.chdir(antes); fs.rmSync(outra, { recursive: true, force: true }); }
});

test('N6: dois perfis não partilham a base de comparação', () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-perfis-'));
    try {
        const a = pastaDosRetratos({ INFORESTUDANTE_PERFIL: 'conta-a' }, raiz);
        const b = pastaDosRetratos({ INFORESTUDANTE_PERFIL: 'conta-b' }, raiz);
        assert.equal(guardarRetrato({ ucs: [{ codigo: 'A' }] }, { pasta: a }).guardado, true);
        assert.deepEqual(lerUltimoRetrato({ pasta: b }), { retrato: null, motivo: 'inexistente' });
        assert.deepEqual(lerUltimoRetrato({ pasta: a }).retrato, { ucs: [{ codigo: 'A' }] });
    } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
});

test('N6: a leitura, a escrita e o vigia usam a pasta do perfil por omissão', () => {
    const g = fs.readFileSync(path.join(RAIZ, 'src', 'retratosGuardados.js'), 'utf8');
    assert.match(g, /function guardarRetrato\(retrato, \{ pasta = pastaDosRetratos\(\)/);
    assert.match(g, /function lerUltimoRetrato\(\{ pasta = pastaDosRetratos\(\)/);
    const v = fs.readFileSync(path.join(RAIZ, 'src', 'vigiaLeituras.js'), 'utf8');
    assert.match(v, /pasta = pastaDosRetratos\(\)/);
});
