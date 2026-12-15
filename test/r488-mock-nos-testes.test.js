const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { arrancarMock } = require('./ajudas/mock');

// R488 (D408, pedido do dono: «procura o teste que falha no check do Mac»). Na primeira corrida depois de um `npm ci`, com o Mac ocupado,
// o mock demorava mais a arrancar do que os 2 a 5 s que cada teste esperava; a espera acabava calada e o teste corria contra um servidor
// que ainda não estava de pé (o primeiro a cair era o «modo replay» de `ler-plataforma.test.js`). Os testes passam a arrancar o mock por
// `test/ajudas/mock.js`: porta escolhida pelo sistema (sem colisões entre ficheiros em paralelo), espera pela linha em que o mock diz que
// está à escuta, com um prazo largo, e um erro claro se ele não arrancar.
const RAIZ = path.join(__dirname, '..');

/** Um módulo que atrasa só o arranque do mock (o `--require` passa ao filho pelo NODE_OPTIONS). */
function atrasoDoMock(/** @type {number} */ ms) {
    const ficheiro = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r488-')), 'atraso.js');
    fs.writeFileSync(ficheiro, `if ((process.argv[1] || '').endsWith('servidor.js')) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ${ms});\n`);
    return ficheiro;
}

test('488: arranca o mock numa porta escolhida pelo sistema e só volta quando ele responde', async () => {
    const m = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    try {
        assert.ok(m.porta > 0);
        assert.equal(m.base, `http://127.0.0.1:${m.porta}`);
        assert.ok((await fetch(`${m.base}/nonio/security/login.do`)).status < 500);
        assert.match(m.saida(), /A correr em http:\/\/localhost:\d+/);
    } finally {
        m.mock.kill();
    }
});

test('488: espera por um mock lento a arrancar (6 s), em vez de seguir sem ele', { timeout: 60000 }, async () => {
    const m = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', NODE_OPTIONS: `--require ${atrasoDoMock(6000)}` } });
    try {
        assert.ok((await fetch(`${m.base}/nonio/security/login.do`)).status < 500);
    } finally {
        m.mock.kill();
    }
});

test('488: dois mocks ao mesmo tempo ficam em portas diferentes', async () => {
    const [a, b] = await Promise.all([arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } }), arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } })]);
    a.mock.kill();
    b.mock.kill();
    assert.notEqual(a.porta, b.porta);
});

test('488: um mock que não arranca dá um erro com o que ele escreveu, sem pendurar', { timeout: 30000 }, async () => {
    const primeiro = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    try {
        await assert.rejects(arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' }, porta: primeiro.porta }), /o mock saiu antes de estar à escuta[\s\S]*EADDRINUSE/);
    } finally {
        primeiro.mock.kill();
    }
});

test('488: um mock que fica calado para lá do prazo dá um erro, sem pendurar', { timeout: 30000 }, async () => {
    const inicio = Date.now();
    await assert.rejects(arrancarMock({ env: { ...process.env, NODE_OPTIONS: `--require ${atrasoDoMock(20000)}` }, prazoMs: 1000 }), /o mock não ficou à escuta em 1 s/);
    assert.ok(Date.now() - inicio < 5000);
});

test('488: nenhum teste lança o mock à mão: todos passam pela ajuda', () => {
    const pasta = path.join(RAIZ, 'test');
    const amao = fs.readdirSync(pasta).filter(f => f.endsWith('.js'))
        .filter(f => /spawn\([^)]*servidor\.js/s.test(fs.readFileSync(path.join(pasta, f), 'utf8').replace(/\/\/.*$/gm, '')));
    assert.deepEqual(amao, []);
});
