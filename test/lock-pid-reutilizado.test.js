const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { adquirirLock, agendadorAtivo, tomarSessao, donoVivo, inicioDoProcesso } = require('../src/lock');

/** C5.1d (N4): um PID reutilizado por outro processo não prende o bloqueio. O dono verdadeiro arrancou antes de criar o lock (`iniciadoEm`). */
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-pid-'));
const MUITO_ANTES = '2000-01-01T00:00:00.000Z';

test('N4: `donoVivo` — vivo e arrancado antes do lock: dono; arrancado depois do lock: PID reutilizado', () => {
    const lock = new Date('2027-01-01T10:00:00.000Z').toISOString();
    const inicio = iso => () => new Date(iso);
    assert.equal(donoVivo({ pid: process.pid, iniciadoEm: lock }, inicio('2027-01-01T09:59:00.000Z')), true);
    assert.equal(donoVivo({ pid: process.pid, iniciadoEm: lock }, inicio('2027-01-01T10:00:01.000Z')), true, 'a hora do ps trunca ao segundo: folga');
    assert.equal(donoVivo({ pid: process.pid, iniciadoEm: lock }, inicio('2027-01-01T10:05:00.000Z')), false, 'arrancou depois do lock: outro processo');
});

test('N4: falha fechado — sem hora de arranque, sem `iniciadoEm` ou com datas ilegíveis, um PID vivo continua dono', () => {
    const lock = '2027-01-01T10:00:00.000Z';
    assert.equal(donoVivo({ pid: process.pid, iniciadoEm: lock }, () => null), true);
    assert.equal(donoVivo({ pid: process.pid }, () => new Date('2030-01-01')), true);
    assert.equal(donoVivo({ pid: process.pid, iniciadoEm: 'lixo' }, () => new Date('2030-01-01')), true);
    assert.equal(donoVivo({ pid: process.pid, iniciadoEm: lock }, () => { throw new Error('sem ps'); }), true);
});

test('N4: um PID que não existe nunca é dono', () => {
    assert.equal(donoVivo({ pid: -1, iniciadoEm: MUITO_ANTES }, () => null), false);
    assert.equal(donoVivo(null, () => null), false);
});

test('N4: `inicioDoProcesso` lê a hora de arranque deste processo (ps), se o sistema tiver ps', t => {
    const inicio = inicioDoProcesso(process.pid);
    if (!inicio) { t.skip('sem ps neste sistema'); return; }
    const agora = Date.now();
    assert.ok(inicio.getTime() <= agora + 1000 && inicio.getTime() > agora - 24 * 3600_000 * 30, String(inicio));
});

test('N4: o agendador.lock de um PID reutilizado (vivo, mas arrancado depois do lock) é recuperado', t => {
    if (!inicioDoProcesso(process.ppid)) { t.skip('sem ps neste sistema'); return; }
    const dir = pasta();
    const ficheiro = path.join(dir, 'agendador.lock');
    try {
        fs.writeFileSync(ficheiro, `${JSON.stringify({ pid: process.ppid, iniciadoEm: MUITO_ANTES, token: 'antigo' })}\n`);
        assert.deepEqual(agendadorAtivo(ficheiro), { ativo: false });
        const libertar = adquirirLock(ficheiro);
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).pid, process.pid);
        libertar();
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N4: o dono verdadeiro (vivo, arrancado antes do lock) continua a recusar', t => {
    if (!inicioDoProcesso(process.ppid)) { t.skip('sem ps neste sistema'); return; }
    const dir = pasta();
    const ficheiro = path.join(dir, 'agendador.lock');
    try {
        fs.writeFileSync(ficheiro, `${JSON.stringify({ pid: process.ppid, iniciadoEm: new Date().toISOString(), token: 'x' })}\n`);
        assert.equal(agendadorAtivo(ficheiro).ativo, true);
        assert.throws(() => adquirirLock(ficheiro), /Já existe um agendador em execução/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('N4: a sessão da conta também se recupera de um PID reutilizado', t => {
    if (!inicioDoProcesso(process.ppid)) { t.skip('sem ps neste sistema'); return; }
    const dir = pasta();
    const ficheiro = path.join(dir, 'sessao.lock');
    try {
        fs.writeFileSync(ficheiro, `${JSON.stringify({ pid: process.ppid, iniciadoEm: MUITO_ANTES, token: 'antigo' })}\n`);
        const libertar = tomarSessao('vigia', ficheiro);
        assert.equal(JSON.parse(fs.readFileSync(ficheiro, 'utf8')).pid, process.pid);
        libertar();
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
