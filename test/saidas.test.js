'use strict';
// B3 (audit R85, D79): o horário (.ics), o relatório e a otimização trazem dados pessoais (UCs, turmas, salas).
// Por omissão vão para `outputs/`, que a policy do Chicla e o .gitignore já protegem, e não para a raiz,
// onde um `make-delivery` os levaria num zip.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { caminhoSaida, PASTA_SAIDAS } = require('../src/saidas');

const RAIZ = path.join(__dirname, '..');

function pastaTemporaria() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'saidas-'));
}

test('caminhoSaida cria outputs/ e devolve o caminho lá dentro', () => {
    const pasta = pastaTemporaria();
    try {
        assert.equal(PASTA_SAIDAS, 'outputs');
        const caminho = caminhoSaida('x.md', pasta);
        assert.equal(caminho, path.join(pasta, 'outputs', 'x.md'));
        assert.ok(fs.statSync(path.join(pasta, 'outputs')).isDirectory());
        assert.equal(caminhoSaida('y.md', pasta), path.join(pasta, 'outputs', 'y.md'), 'chamar duas vezes não falha');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o relatório escreve em outputs/ e não deixa nada novo na raiz', () => {
    const pasta = pastaTemporaria();
    try {
        fs.writeFileSync(path.join(pasta, 'resultado-123.json'), '[]');
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', 'relatorio.js')], { cwd: pasta, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr + r.stdout);
        assert.deepEqual(fs.readdirSync(pasta).sort(), ['outputs', 'resultado-123.json']);
        assert.deepEqual(fs.readdirSync(path.join(pasta, 'outputs')), ['relatorio-123.md']);
        assert.match(r.stdout, /outputs[\\/]relatorio-123\.md/);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('o otimizar e o relatório escolhem o destino por caminhoSaida (guarda contra voltar à raiz)', () => {
    for (const ficheiro of ['otimizar.js', 'relatorio.js', 'ics-cli.js']) {
        const codigo = fs.readFileSync(path.join(RAIZ, 'src', ficheiro), 'utf8');
        assert.match(codigo, /caminhoSaida/, `${ficheiro} tem de usar caminhoSaida`);
    }
    const otimizar = fs.readFileSync(path.join(RAIZ, 'src', 'otimizar.js'), 'utf8');
    assert.doesNotMatch(otimizar, /const destino = `otimizacao-/, 'o otimizar não pode escrever na raiz');
});

test('outputs/ está na policy e no .gitignore', () => {
    const politica = JSON.parse(fs.readFileSync(path.join(RAIZ, 'chicla.policy.json'), 'utf8'));
    assert.ok([...(politica.paths || []), ...(politica.names || [])].some(x => x.replace(/\/$/, '') === 'outputs'));
    assert.match(fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8'), /^\/outputs\/$/m);
});
