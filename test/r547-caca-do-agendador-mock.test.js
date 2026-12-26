'use strict';
// R547 (D474): a caça VERDADEIRA lançada como o agendador a lança, contra o mock: com o bloqueio e a sessão dele tomados por este processo. SÓ o mock (regra 1).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');
const { arrancarMock } = require('./ajudas/mock');
const { adquirirLock, tomarSessao } = require('../src/lock');
const { CODIGO_ABERTURA_NOVA } = require('../src/depoisDaHoraH');

const ED = 'Estruturas Discretas';
/** @param {{ argumentos?: string[], env?: any, dia?: string, comToken?: boolean }} o */
async function correr({ argumentos = [], env = {}, dia = '2026-09-15', comToken = true }) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r547-'));
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ diaExecucao: dia, horaExecucao: '11:00:00', unidadesCurriculares: [{ nome: ED, opcoes: ['TP2', 'TP3'] }, { nome: 'Análise Matemática I', opcoes: ['TP1', 'TP3'] }] }));
    const base = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, ...(process.env.PLAYWRIGHT_BROWSERS_PATH ? { PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH } : {}) };
    const { mock, porta, saida } = await arrancarMock({ env: { ...base, MOCK_DELAY_MS: '0' } });
    const largarLock = adquirirLock(path.join(pasta, 'agendador.lock'));
    const largarSessao = tomarSessao('agendador', path.join(pasta, 'sessao.lock'));
    try {
        const filho = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'caca-cli.js'), ...argumentos], {
            cwd: pasta, stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...base, MOCK_BASE_URL: `http://localhost:${porta}`, HEADLESS: 'true', INFORESTUDANTE_USER: 'qualquer', INFORESTUDANTE_PASS: 'qualquer', DRY_RUN: 'false', INFORESTUDANTE_UCS: JSON.stringify([ED]), CACA_ATE_MS: String(Date.now() + 60_000), ...(comToken ? { SESSAO_TOKEN: largarSessao.token } : {}), ...env }
        });
        let texto = '';
        filho.stdout.on('data', d => { texto += d; });
        filho.stderr.on('data', d => { texto += d; });
        const codigo = await new Promise(r => { filho.on('close', r); });
        return { codigo, texto, gravadas: [...saida().matchAll(/"(\w+)" gravou a turma "([^"]+)"/g)].map(m => `${m[1]}:${m[2]}`) };
    } finally {
        largarSessao();
        largarLock();
        mock.kill();
        fs.rmSync(pasta, { recursive: true, force: true });
    }
}

test('a caça do agendador passa com a sessão dele, vê só as UCs que faltam, e por omissão não grava', { timeout: 90_000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const [avisa, inscreve] = await Promise.all([
        correr({ argumentos: ['--uma-vez'], env: { CACA_ENTRE_ABERTURAS: '1' }, dia: '2099-02-15' }),
        correr({ argumentos: ['--uma-vez', '--inscrever'] })
    ]);
    assert.equal(avisa.codigo, 0, avisa.texto);
    assert.match(avisa.texto, /Estruturas Discretas\] Vaga em/);
    assert.doesNotMatch(avisa.texto, /Análise Matemática/);
    assert.deepEqual(avisa.gravadas, []);
    assert.equal(inscreve.codigo, 0, inscreve.texto);
    assert.deepEqual(inscreve.gravadas, ['ed:TP3']);
});

test('sem a prova de que é filha dele é recusada; com uma abertura que ele não conhece sai com o código dela', { timeout: 60_000 }, async () => {
    const [estranha, nova] = await Promise.all([correr({ comToken: false }), correr({ dia: '2099-02-15' })]);
    assert.equal(estranha.codigo, 1, estranha.texto);
    assert.match(estranha.texto, /não arrancou/);
    assert.equal(nova.codigo, CODIGO_ABERTURA_NOVA, nova.texto);
});
