const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { tomarSessao, recusarSeAgendadorAtivo } = require('../src/lock');

const RAIZ = path.join(__dirname, '..');

function pasta() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-sessao-'));
}

/** Um dono vivo que não somos nós: o processo que lançou os testes. */
function donoVivo(ficheiro, token = 'do-outro') {
    fs.writeFileSync(ficheiro, `${JSON.stringify({ pid: process.ppid, iniciadoEm: new Date().toISOString(), token })}\n`);
}

function comAmbiente(chaves, fn) {
    const antes = {};
    for (const [k, v] of Object.entries(chaves)) {
        antes[k] = process.env[k];
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    try { return fn(); } finally {
        for (const [k, v] of Object.entries(antes)) {
            if (v === undefined) delete process.env[k]; else process.env[k] = v;
        }
    }
}

test('N1/N2: a sessão da conta recusa uma segunda sessão de outro processo', () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    try {
        donoVivo(ficheiro);
        comAmbiente({ SESSAO_TOKEN: undefined }, () => {
            assert.throws(() => tomarSessao('inscrever', ficheiro), /sessão.*em execução.*inscrever abriria uma segunda sessão/s);
        });
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).token, 'do-outro', 'o ficheiro do outro dono não se mexe');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N1: um token que não é o do dono não deixa passar', () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    try {
        donoVivo(ficheiro);
        comAmbiente({ SESSAO_TOKEN: 'outro-token' }, () => {
            assert.throws(() => tomarSessao('inscrever', ficheiro), /segunda sessão/);
        });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N1: o filho do agendador (o token do dono no ambiente) passa sem tocar no ficheiro', () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    try {
        donoVivo(ficheiro);
        const antes = fs.readFileSync(ficheiro, 'utf8');
        comAmbiente({ SESSAO_TOKEN: 'do-outro' }, () => {
            const libertar = tomarSessao('inscrever', ficheiro);
            libertar();
        });
        assert.equal(fs.readFileSync(ficheiro, 'utf8'), antes, 'o filho não liberta a sessão do pai');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a sessão toma-se e liberta-se, e o mesmo processo pode voltar a pedi-la', () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    try {
        const libertar = comAmbiente({ SESSAO_TOKEN: undefined }, () => tomarSessao('vigia', ficheiro));
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).pid, process.pid);
        assert.equal(typeof libertar.token, 'string');
        const segunda = tomarSessao('autopiloto', ficheiro);
        segunda();
        assert.equal(fs.existsSync(ficheiro), true, 'o segundo pedido do mesmo processo não liberta o primeiro');
        libertar();
        assert.equal(fs.existsSync(ficheiro), false);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('uma sessão de um processo que já morreu é recuperada', () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    try {
        fs.writeFileSync(ficheiro, '{"pid":-1,"token":"antigo"}\n');
        const libertar = comAmbiente({ SESSAO_TOKEN: undefined }, () => tomarSessao('listar', ficheiro));
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).pid, process.pid);
        libertar();
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N2: recusarSeAgendadorAtivo toma a sessão (as ferramentas protegem-se umas das outras)', () => {
    const dir = pasta();
    const lockAgendador = path.join(dir, 'agendador.lock');
    try {
        donoVivo(path.join(dir, 'sessao.lock'));
        comAmbiente({ SESSAO_LOCK_PATH: undefined, SESSAO_TOKEN: undefined }, () => {
            assert.throws(() => recusarSeAgendadorAtivo('vigia-plataforma', lockAgendador), /segunda sessão/);
        });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N2: uma ferramenta que acaba liberta a sessão (verificado de fora, por outro processo)', () => {
    const dir = pasta();
    const lockAgendador = path.join(dir, 'agendador.lock');
    try {
        /** @type {NodeJS.ProcessEnv} */
        const env = { ...process.env, AGENDADOR_LOCK_PATH: lockAgendador };
        delete env.SESSAO_LOCK_PATH;
        delete env.SESSAO_TOKEN;
        const r = spawnSync(process.execPath, ['-e', `
            const { recusarSeAgendadorAtivo } = require(${JSON.stringify(path.join(RAIZ, 'src/lock.js'))});
            recusarSeAgendadorAtivo('vigia');
            console.log(require('fs').existsSync(${JSON.stringify(path.join(dir, 'sessao.lock'))}) ? 'dentro:tomada' : 'dentro:nao');
        `], { env, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr);
        assert.match(r.stdout, /dentro:tomada/);
        assert.equal(fs.existsSync(path.join(dir, 'sessao.lock')), false);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N1: dois processos reais não têm a sessão ao mesmo tempo', async () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    /** @type {NodeJS.ProcessEnv} */
        /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env, SESSAO_LOCK_PATH: ficheiro };
    delete env.SESSAO_TOKEN;
    const filho = spawn(process.execPath, ['-e', `
        const { tomarSessao } = require(${JSON.stringify(path.join(RAIZ, 'src/lock.js'))});
        tomarSessao('inscrever');
        console.log('tomada');
        setInterval(() => {}, 1000);
    `], { env, stdio: ['ignore', 'pipe', 'inherit'] });
    try {
        await new Promise((resolve, reject) => {
            filho.stdout.on('data', d => { if (String(d).includes('tomada')) resolve(undefined); });
            filho.on('error', reject);
            filho.on('exit', () => reject(new Error('o filho saiu antes de tomar a sessão')));
        });
        comAmbiente({ SESSAO_TOKEN: undefined }, () => {
            assert.throws(() => tomarSessao('inscrever', ficheiro), new RegExp(`PID ${filho.pid}`));
        });
    } finally {
        filho.kill();
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('N1: `node src/inscrever.js` com a sessão ocupada pára antes de ler a config ou abrir o site', () => {
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    try {
        donoVivo(ficheiro);
        /** @type {NodeJS.ProcessEnv} */
        const env = { ...process.env, SESSAO_LOCK_PATH: ficheiro, DRY_RUN: 'true', MOCK_BASE_URL: 'http://127.0.0.1:9' };
        delete env.SESSAO_TOKEN;
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src/inscrever.js')], { env, cwd: dir, encoding: 'utf8', timeout: 20_000 });
        assert.equal(r.status, 1, `${r.stdout}\n${r.stderr}`);
        assert.match(r.stderr, /segunda sessão/);
        assert.doesNotMatch(r.stdout + r.stderr, /Início da execução/);
        assert.deepEqual(fs.readdirSync(dir), ['sessao.lock'], 'não escreveu registos nem estado');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N1: o agendador toma a sessão e passa o token ao filho (`inscrever`)', () => {
    const fonte = fs.readFileSync(path.join(RAIZ, 'src/agendar.js'), 'utf8');
    assert.match(fonte, /tomarSessao\('agendar'\)/);
    assert.match(fonte, /tokenDaSessao: libertarSessao\.token/);
    assert.match(fs.readFileSync(path.join(RAIZ, 'src/cicloAgendado.js'), 'utf8'), /SESSAO_TOKEN: tokenDaSessao/);
    assert.ok(fonte.indexOf("tomarSessao('agendar')") > fonte.indexOf('adquirirLock()'));
    assert.match(fonte, /libertarSessao\(\)/);
});

test('N1: o `inscrever` solto toma a sessão e liberta-a ao sair (verificado de fora)', () => {
    const dir = pasta();
    try {
        /** @type {NodeJS.ProcessEnv} */
        const env = { ...process.env, SESSAO_LOCK_PATH: path.join(dir, 'sessao.lock'), DRY_RUN: 'true', MOCK_BASE_URL: 'http://127.0.0.1:9' };
        delete env.SESSAO_TOKEN;
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src/inscrever.js')], { env, cwd: dir, encoding: 'utf8', timeout: 20_000 });
        assert.doesNotMatch(r.stderr, /segunda sessão/, 'a sessão estava livre');
        assert.equal(fs.existsSync(path.join(dir, 'sessao.lock')), false, 'a sessão ficou livre à saída');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
