'use strict';
// C5.4g (AN-B4, auditoria da R369): o mock só ouve em 127.0.0.1 (aceita qualquer credencial: não pode estar na rede local) e recusa corpos
// de POST com mais de 1 MB (413), sem cair.
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
const externo = () => Object.values(os.networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal)?.address;

async function comMock(fn) {
    const porta = 4800 + Math.floor(Math.random() * 400);
    const mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], { env: { ...process.env, MOCK_PORT: String(porta), MOCK_DELAY_MS: '0' } });
    try {
        for (let i = 0; i < 50; i++) {
            try { await fetch(`http://127.0.0.1:${porta}/nonio/security/login.do`); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); }
            if (i === 49) throw new Error('o mock não arrancou');
        }
        await fn(porta);
    } finally { mock.kill(); }
}

const postar = (porta, caminho, corpo) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: porta, path: caminho, method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(corpo) } }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject);
    req.end(corpo);
});

test('C5.4g: o mock responde em 127.0.0.1 e recusa ligações pelo endereço de rede da máquina', { timeout: 30000 }, async (t) => {
    const ip = externo();
    await comMock(async porta => {
        assert.equal((await fetch(`http://127.0.0.1:${porta}/nonio/security/login.do`)).status < 500, true);
        if (!ip) { t.diagnostic('sem interface de rede externa: só se provou o loopback'); return; }
        const erro = await new Promise(resolve => { const s = net.connect({ host: ip, port: porta }); s.on('connect', () => { s.destroy(); resolve(null); }); s.on('error', e => resolve(/** @type {NodeJS.ErrnoException} */ (e).code)); });
        assert.equal(erro, 'ECONNREFUSED', `o mock não pode ouvir em ${ip}`);
    });
});

test('C5.4g: um POST pequeno continua a funcionar (login e gravar)', { timeout: 30000 }, async () => {
    await comMock(async porta => {
        assert.equal(await postar(porta, '/nonio/security/login.do', 'user=a&pass=b'), 302);
    });
});

test('C5.4g: um corpo de POST acima de 1 MB é recusado com 413 e o mock continua de pé', { timeout: 30000 }, async () => {
    await comMock(async porta => {
        const estado = await postar(porta, '/nonio/security/login.do', `x=${'a'.repeat(2 * 1024 * 1024)}`).catch(err => (/** @type {NodeJS.ErrnoException} */ (err).code));
        assert.ok(estado === 413 || estado === 'ECONNRESET' || estado === 'EPIPE', `recusado, não aceite: ${estado}`);
        assert.equal(estado, 413, 'diz 413 em vez de largar a ligação');
        assert.equal(await postar(porta, '/nonio/security/login.do', 'user=a&pass=b'), 302, 'o mock continua a responder');
    });
});
