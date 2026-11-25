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

const { agendadorAtivo, recusarSeAgendadorAtivo } = require('../src/lock');
const { spawnSync } = require('node:child_process');

function comLockFalso(dados, corpo) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-lock-ativo-'));
    const ficheiro = path.join(pasta, 'agendador.lock');
    try {
        if (dados !== null) fs.writeFileSync(ficheiro, `${JSON.stringify(dados)}\n`);
        return corpo(ficheiro);
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

test('C0.5: agendadorAtivo distingue sem lock, lock de processo vivo e lock órfão', () => {
    const terminado = spawnSync(process.execPath, ['-e', '0']).pid;
    comLockFalso(null, f => assert.deepEqual(agendadorAtivo(f), { ativo: false }));
    comLockFalso({ pid: process.pid, token: 'x' }, f => assert.deepEqual(agendadorAtivo(f), { ativo: true, pid: process.pid }));
    comLockFalso({ pid: terminado, token: 'x' }, f => assert.deepEqual(agendadorAtivo(f), { ativo: false }));
    comLockFalso('lixo', f => assert.deepEqual(agendadorAtivo(f), { ativo: false }));
});

test('C0.5: recusarSeAgendadorAtivo diz a ferramenta e o PID, e não mexe no lock', () => {
    comLockFalso({ pid: process.pid, token: 'x' }, f => {
        assert.throws(() => recusarSeAgendadorAtivo('vigia', f), new RegExp(`vigia.*agendador.*PID ${process.pid}|agendador.*PID ${process.pid}.*vigia`, 's'));
        assert.equal(fs.existsSync(f), true);
    });
    comLockFalso(null, f => assert.doesNotThrow(() => recusarSeAgendadorAtivo('vigia', f)));
});

test('C0.5: vigia, capturar, listar e configurar recusam abrir uma 2.ª sessão com o agendador ativo, antes de qualquer browser', () => {
    for (const [ficheiro, marcador] of [['vigia.js', 'async function vigiar('], ['capturar.js', 'async function main()'], ['listarTurmas.js', 'async function main()'], ['configurar-cli.js', 'async function main()']]) {
        const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', ficheiro), 'utf8');
        const corpo = fonte.slice(fonte.indexOf(marcador));
        const guarda = corpo.indexOf('recusarSeAgendadorAtivo(');
        assert.ok(guarda > 0, `${ficheiro} não chama recusarSeAgendadorAtivo`);
        assert.ok(guarda < corpo.indexOf('chromium.launch('), `${ficheiro} abre o browser antes de verificar o lock`);
    }
});

test('C0.5: o vigia falha logo com o agendador ativo (sem config, sem browser)', async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'inforestudante-lock-vigia-'));
    const ficheiro = path.join(pasta, 'agendador.lock');
    fs.writeFileSync(ficheiro, `${JSON.stringify({ pid: process.pid, token: 'x' })}\n`);
    process.env.AGENDADOR_LOCK_PATH = ficheiro;
    try {
        const { vigiar } = require('../src/vigia');
        await assert.rejects(vigiar({ umaVez: true }), /agendador/);
    } finally {
        delete process.env.AGENDADOR_LOCK_PATH;
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
