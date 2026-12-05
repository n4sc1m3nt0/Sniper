'use strict';

// C3.3 / D47: o ciclo completo do `vigiar` contra o mock (nunca o site real).
// Em «Estruturas Discretas» o TP2 está sem vagas e o TP3 tem vaga.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');

/** @returns {Promise<number>} */
function portaLivre() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.listen(0, () => { const { port } = /** @type {import('node:net').AddressInfo} */ (srv.address()); srv.close(() => resolve(port)); });
        srv.on('error', reject);
    });
}

/** @type {import('node:child_process').ChildProcess | undefined} */
let mock;
let porta = 0;
// Um só mock por ficheiro: o login.js lê MOCK_BASE_URL uma única vez, ao ser carregado.
test.before(async () => {
    porta = await portaLivre();
    mock = spawn(process.execPath, [path.join(RAIZ, 'mock', 'servidor.js')], {
        env: { ...process.env, MOCK_PORT: String(porta), MOCK_DELAY_MS: '0' },
        stdio: ['ignore', 'ignore', 'ignore']
    });
    for (let i = 0; i < 60; i++) {
        try { await fetch(`http://localhost:${porta}/nonio/security/login.do`); break; }
        catch (_) { await new Promise(resolve => setTimeout(resolve, 50)); }
    }
    process.env.MOCK_BASE_URL = `http://localhost:${porta}`;
});
test.after(() => { if (mock) mock.kill(); });

test('vigiar (uma vez): avisa a turma com vaga, não a esgotada, e não submete nada', { timeout: 60000 }, async t => {
    try { await require('playwright').chromium.launch().then(b => b.close()); } catch (_) { t.skip('browser indisponível'); return; }
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-mock-'));
    const cwdAntes = process.cwd();
    const ambienteAntes = { ...process.env };
    try {
        fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({
            diaExecucao: '2027-02-15', horaExecucao: '11:00:00',
            unidadesCurriculares: [{ nome: 'Estruturas Discretas', opcoes: ['TP2', 'TP3'] }]
        }));
        process.chdir(pasta);
        Object.assign(process.env, { INFORESTUDANTE_USER: 'qualquer', INFORESTUDANTE_PASS: 'qualquer', HEADLESS: 'true', AGENDADOR_LOCK_PATH: path.join(pasta, 'agendador.lock') });
        const { vigiar } = require('../src/vigia');
        /** @type {string[]} */
        const linhas = [];
        /** @type {{ titulo: string, corpo: string }[]} */
        const avisos = [];
        await vigiar({ umaVez: true }, { saida: m => linhas.push(m), avisar: (_config, titulo, corpo) => { avisos.push({ titulo, corpo }); } });

        assert.equal(avisos.length, 1, `avisos: ${JSON.stringify(avisos)}`);
        assert.match(avisos[0].titulo, /Estruturas Discretas/);
        assert.match(avisos[0].corpo, /TP3/);
        assert.doesNotMatch(avisos[0].corpo, /TP2/);
        assert.ok(linhas.some(l => /TP3/.test(l)) && !linhas.some(l => /Vaga disponível em TP2/.test(l)));
        assert.ok(linhas.some(l => /Nenhuma inscrição foi submetida/.test(l)));
        assert.deepEqual(fs.readdirSync(pasta).sort(), ['config.json', 'sessao.lock'], 'o vigia só escreve a sessão da conta (C5.1a, N2) e mais nada no disco');
    } finally {
        process.chdir(cwdAntes);
        for (const k of Object.keys(process.env)) if (!(k in ambienteAntes)) delete process.env[k];
        Object.assign(process.env, ambienteAntes);
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
