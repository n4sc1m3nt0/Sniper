'use strict';
// C5.4h1 (AN-M3, auditoria da R369): o `main()` do agendador, o caminho do dia D, corrido de verdade (num processo à parte, numa pasta temporária,
// com o mock a servir o relógio): NO-GO do relógio, NO-GO do computador, ponto de controlo ultrapassado, três tentativas, sucesso à primeira,
// e o lock e a sessão libertados em todos os casos. Hora H no passado: não há esperas de horas; as três tentativas esperam 5 s entre si.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
const CORRER = path.join(__dirname, 'ajudas', 'correr-agendador.js');
const PORTA = 5300 + Math.floor(Math.random() * 400);
const MOCK = `http://127.0.0.1:${PORTA}/nonio/`;
const CONFIG = { diaExecucao: '2026-01-02', horaExecucao: '11:00:00', timeoutEsperaMinutos: 1, warmupMinutos: 5, keepAliveSegundos: 30, conflitosReserva: 'avisar',
    unidadesCurriculares: [{ nome: 'UC Teste', opcoes: ['T1'] }], notificacao: { ativa: false, ntfyTopic: 'x', timeoutMs: 1000 } };

let mock;
test.before(async () => {
    mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], { env: { ...process.env, MOCK_PORT: String(PORTA), MOCK_DELAY_MS: '0' } });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${MOCK}security/login.do`); return; } catch (_) { await new Promise(r => setTimeout(r, 100)); }
    }
    throw new Error('o mock não arrancou');
});
test.after(() => { mock?.kill(); });

/** Uma pasta temporária com o `config.json`, e um `src/inscrever.js` de mentira que conta as chamadas e sai com `STUB_SAIDA`. */
function pastaDeTeste() {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h1-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify(CONFIG));
    fs.mkdirSync(path.join(pasta, 'src'));
    fs.writeFileSync(path.join(pasta, 'src', 'inscrever.js'), "require('fs').appendFileSync('tentativas.txt', 'x\\n'); process.exit(Number(process.env.STUB_SAIDA || 0));\n");
    return pasta;
}

function correr(pasta, env = {}) {
    return new Promise(resolve => {
        const filho = spawn(process.execPath, [CORRER], { cwd: pasta, env: { ...process.env, SESSAO_TOKEN: '', AGENDADOR_LOCK_PATH: '', SESSAO_LOCK_PATH: '', DRY_RUN: 'true', MOCK_BASE_URL: MOCK, ...env } });
        let saida = '';
        filho.stdout.on('data', d => { saida += d; });
        filho.stderr.on('data', d => { saida += d; });
        filho.on('close', codigo => resolve({ codigo, saida }));
    });
}
const lerEstado = pasta => JSON.parse(fs.readFileSync(path.join(pasta, 'agendador.estado.json'), 'utf8'));
const tentativas = pasta => { try { return fs.readFileSync(path.join(pasta, 'tentativas.txt'), 'utf8').split('\n').filter(Boolean).length; } catch (_) { return 0; } };
const limpar = pasta => fs.rmSync(pasta, { recursive: true, force: true });
const libertados = pasta => assert.deepEqual(['agendador.lock', 'sessao.lock'].filter(f => fs.existsSync(path.join(pasta, f))), [], 'o lock e a sessão ficam libertados');

test('C5.4h1: relógio do servidor indisponível: NO-GO, não inscreve, estado «parado» e locks libertados', { timeout: 60000 }, async () => {
    const pasta = pastaDeTeste();
    try {
        const r = await correr(pasta, { MOCK_BASE_URL: 'http://127.0.0.1:1/nonio/' });
        assert.match(r.saida, /NO-GO: relógio do servidor indisponível/);
        assert.match(r.saida, /Lock do agendador libertado\./);
        assert.equal(tentativas(pasta), 0, 'o inscrever nunca arrancou');
        assert.equal(lerEstado(pasta).fase, 'parado');
        libertados(pasta);
    } finally { limpar(pasta); }
});

test('C5.4h1: o computador sem condições seguras: NO-GO, não inscreve e locks libertados', { timeout: 60000 }, async () => {
    const pasta = pastaDeTeste();
    try {
        const r = await correr(pasta); // sem TESTE_HOST: corre a verificação a sério; no Linux recusa sempre, no macOS depende da máquina
        if (process.platform !== 'darwin') assert.match(r.saida, /NO-GO: host sem condições seguras/, 'só o macOS tem adaptador; no resto recusa sempre');
        if (/NO-GO: host sem condições seguras/.test(r.saida)) { assert.equal(tentativas(pasta), 0); assert.doesNotMatch(r.saida, /Aquecimento/, 'depois do NO-GO não segue para o aquecimento'); }
        libertados(pasta);
        assert.match(r.saida, /Lock do agendador libertado\./);
    } finally { limpar(pasta); }
});

test('C5.4h1: com o computador a passar e a hora H já passada, o primeiro ponto de controlo dá NO-GO e não inscreve', { timeout: 60000 }, async () => {
    const pasta = pastaDeTeste();
    try {
        const r = await correr(pasta, { TESTE_HOST: 'ok' });
        assert.match(r.saida, /NO-GO em T-60: ponto de controlo ultrapassado\. Inscrição não iniciada\./);
        assert.equal(tentativas(pasta), 0);
        assert.equal(lerEstado(pasta).fase, 'parado');
        libertados(pasta);
    } finally { limpar(pasta); }
});

test('C5.4h1: o inscrever termina bem à primeira: uma só tentativa, estado «terminado» e locks libertados', { timeout: 60000 }, async () => {
    const pasta = pastaDeTeste();
    try {
        const r = await correr(pasta, { TESTE_HOST: 'ok', TESTE_PONTOS: 'ok', STUB_SAIDA: '0' });
        assert.match(r.saida, /inscrever\.js terminou normalmente\./);
        assert.equal(tentativas(pasta), 1);
        assert.equal(lerEstado(pasta).fase, 'terminado');
        assert.equal(r.codigo, 0);
        libertados(pasta);
    } finally { limpar(pasta); }
});

test('C5.4h1: o inscrever rebenta sempre: três tentativas, depois desiste, estado «parado» e locks libertados', { timeout: 60000 }, async () => {
    const pasta = pastaDeTeste();
    try {
        const r = await correr(pasta, { TESTE_HOST: 'ok', TESTE_PONTOS: 'ok', STUB_SAIDA: '1' });
        assert.equal(tentativas(pasta), 3);
        assert.match(r.saida, /rebentou por completo \(tentativa 1\/3\)/);
        assert.match(r.saida, /rebentou por completo \(tentativa 3\/3\)/);
        assert.match(r.saida, /Desisti depois de 3 tentativas/);
        assert.equal(lerEstado(pasta).fase, 'parado');
        libertados(pasta);
    } finally { limpar(pasta); }
});

test('C5.4h1: um agendador já em execução (lock de um processo vivo): recusa e não toca no lock do outro', { timeout: 60000 }, async () => {
    const pasta = pastaDeTeste();
    try {
        const dono = { pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'de-outro' };
        fs.writeFileSync(path.join(pasta, 'agendador.lock'), `${JSON.stringify(dono)}\n`, { mode: 0o600 });
        const r = await correr(pasta, { TESTE_HOST: 'ok', TESTE_PONTOS: 'ok' });
        assert.match(r.saida, /FIM erro Já existe um agendador em execução/);
        assert.equal(r.codigo, 1);
        assert.equal(JSON.parse(fs.readFileSync(path.join(pasta, 'agendador.lock'), 'utf8')).token, 'de-outro');
        assert.equal(tentativas(pasta), 0);
    } finally { limpar(pasta); }
});

test('C5.4h1: a sessão da conta ocupada por outro processo: recusa (regra 5) e liberta o lock do agendador que tinha tomado', { timeout: 60000 }, async () => {
    const pasta = pastaDeTeste();
    try {
        const dono = { pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'de-outro' };
        fs.writeFileSync(path.join(pasta, 'sessao.lock'), `${JSON.stringify(dono)}\n`, { mode: 0o600 });
        const r = await correr(pasta, { TESTE_HOST: 'ok', TESTE_PONTOS: 'ok' });
        assert.match(r.saida, /FIM erro .*uma sessão na conta/);
        assert.equal(r.codigo, 1);
        assert.equal(fs.existsSync(path.join(pasta, 'agendador.lock')), false, 'o lock do agendador não fica preso');
        assert.equal(tentativas(pasta), 0);
    } finally { limpar(pasta); }
});
