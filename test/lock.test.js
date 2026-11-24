const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { adquirirLock } = require('../src/lock');

test('lock impede uma segunda instância e é libertado pelo proprietário', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-lock-'));
    const ficheiro = path.join(pasta, 'agendador.lock');
    try {
        const libertar = adquirirLock(ficheiro);
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).pid, process.pid);
        assert.throws(() => adquirirLock(ficheiro), /Já existe um agendador em execução/);
        libertar();
        assert.equal(fs.existsSync(ficheiro), false);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('lock recupera ficheiro órfão de processo terminado', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-lock-stale-'));
    const ficheiro = path.join(pasta, 'agendador.lock');
    try {
        fs.writeFileSync(ficheiro, '{"pid":-1,"token":"antigo"}\n');
        const libertar = adquirirLock(ficheiro);
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).pid, process.pid);
        assert.equal(fs.existsSync(`${ficheiro}.recovery`), false);
        libertar();
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('lock não remove o ficheiro de outro proprietário ao libertar', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-lock-owner-'));
    const ficheiro = path.join(pasta, 'agendador.lock');
    try {
        const libertar = adquirirLock(ficheiro);
        fs.writeFileSync(ficheiro, '{"pid":-1,"token":"outro"}\n');
        libertar();
        assert.equal(fs.existsSync(ficheiro), true);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
