'use strict';
// R560: a instalação e a atualização dizem os passos; o que o npm e o Playwright escrevem só aparece quando falham.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');

test('560: o instalar.sh cala um passo que corre bem e mostra o fim da saída de um que falha', () => {
    const fonte = fs.readFileSync(path.join(RAIZ, 'instalar.sh'), 'utf8');
    const funcao = /^calado\(\) \{.*\}$/m.exec(fonte);
    assert.ok(funcao, 'o instalar.sh tem a função calado');
    for (const passo of ['npm install', 'npx playwright install']) assert.match(fonte, new RegExp(`^calado ${passo}.*\\|\\| erro `, 'm'), passo);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r560-'));
    try {
        const correr = (/** @type {string} */ c) => spawnSync('bash', ['-c', `set -euo pipefail\ntmp="$1"\n${funcao[0]}\n${c}`, 'x', tmp], { encoding: 'utf8' });
        const bem = correr('calado bash -c "echo barulho; echo aviso >&2"; echo fim');
        assert.deepEqual([bem.status, bem.stdout, bem.stderr], [0, 'fim\n', '']);
        const mal = correr('calado bash -c "seq 1 50; echo porque >&2; exit 3" || { echo parou; exit 1; }');
        assert.equal(mal.status, 1);
        assert.match(mal.stderr, /porque/);
        assert.equal(mal.stderr.trim().split('\n').length, 20, 'só as últimas linhas');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('560: o «sniper atualizar» também só mostra a saída de um passo que falhou, e só dos que não podem falhar', () => {
    const correr = (/** @type {string} */ opcoes) => spawnSync(process.execPath, ['-e', `
        const { executarReal } = require('./scripts/atualizar.js');
        const r = executarReal(process.execPath, ['-e', 'console.log("barulho"); console.error("porque"); process.exit(+process.argv[1])', ...${opcoes}[0]], ${opcoes}[1]);
        process.stdout.write('estado ' + r.status);`], { cwd: RAIZ, encoding: 'utf8' });
    const bem = correr('[["0"], { mostrarFalha: true }]');
    assert.deepEqual([bem.stdout, bem.stderr], ['estado 0', '']);
    const mal = correr('[["3"], { mostrarFalha: true }]');
    assert.equal(mal.stdout, 'estado 3');
    assert.match(mal.stderr, /barulho\nporque/);
    assert.equal(correr('[["3"], {}]').stderr, '', 'um passo que pode falhar não assusta');
    const fonte = fs.readFileSync(path.join(RAIZ, 'scripts/atualizar.js'), 'utf8');
    for (const passo of ["'npm', ['install'", "'npx', ['playwright', 'install'", "'instalar-comando.js')]"]) {
        const linha = fonte.split('\n').find(l => l.includes('executar(') && l.includes(passo));
        assert.match(String(linha), /mostrarFalha: true/, passo);
    }
});
