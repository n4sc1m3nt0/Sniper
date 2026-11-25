const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { resolverFixture } = require('../mock/replay');

const RAIZ = path.join(__dirname, '..');

test('reproduz páginas e feeds reais anonimizados por identificador curto', () => {
    const pagina = resolverFixture('01');
    const feed = resolverFixture('04-feed');
    assert.equal(/** @type {any} */ (pagina).tipo, 'text/html; charset=utf-8');
    assert.equal(/** @type {any} */ (pagina).conteudo, fs.readFileSync(path.join(__dirname, 'fixtures/real/01-analise-matematica-i.html'), 'utf8'));
    assert.deepEqual(JSON.parse(/** @type {any} */ (feed).conteudo), JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/real/04-tecnologias-da-informatica-e-computadores-feed.json'), 'utf8')));
});

test('rejeita caminhos, nomes desconhecidos e ficheiros fora da lista de fixtures', () => {
    assert.equal(resolverFixture('../.env'), null);
    assert.equal(resolverFixture('01/../../.env'), null);
    assert.equal(resolverFixture('99'), null);
    assert.equal(resolverFixture('01-README'), null);
});

test('servidor no modo replay só serve fixtures e recusa gravações', { timeout: 10000 }, async () => {
    const porta = 5400 + Math.floor(Math.random() * 400);
    const servidor = spawn(process.execPath, [path.join(RAIZ, 'mock/servidor.js')], {
        env: { ...process.env, MOCK_PORT: String(porta), MOCK_MODO: 'replay', MOCK_DELAY_MS: '0' },
        stdio: ['ignore', 'ignore', 'ignore']
    });
    const terminou = new Promise(resolve => servidor.once('exit', resolve));
    try {
        let resposta;
        for (let i = 0; i < 40; i++) {
            try { resposta = await fetch(`http://localhost:${porta}/replay/01`); break; }
            catch (_) { await new Promise(resolve => setTimeout(resolve, 50)); }
        }
        assert.ok(resposta, 'servidor iniciou');
        assert.equal(resposta.status, 200);
        assert.match(resposta.headers.get('content-type'), /text\/html/);
        assert.equal(await resposta.text(), /** @type {any} */ (resolverFixture('01')).conteudo);
        assert.equal((await fetch(`http://localhost:${porta}/replay/01-feed`)).status, 200);
        assert.equal((await fetch(`http://localhost:${porta}/nonio/gravar.do`, { method: 'POST' })).status, 405);
        assert.equal((await fetch(`http://localhost:${porta}/replay/../../.env`)).status, 404);
    } finally {
        servidor.kill();
        await terminou;
    }
});
