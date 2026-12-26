'use strict';
// R545 (D470): o agendador de ponta a ponta. Da R252 à R544 as verificações de T-60 recusavam correr porque o próprio agendador estava a correr
// (a guarda da regra 5), e nenhuma inscrição agendada passava daí. Os testes não o viam porque trocavam os pontos ou os filhos por dublês.
// Aqui os filhos são os verdadeiros, com o mock a fazer de site. Nada se grava: `DRY_RUN=true`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { arrancarMock } = require('./ajudas/mock');
const { horaDeCoimbra } = require('./ajudas/hora');

const RAIZ = path.join(__dirname, '..');
const CORRER = path.join(__dirname, 'ajudas', 'correr-agendador-real.js');

/** @param {any} extra */
function pastaDeTeste(extra) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r545-'));
    fs.symlinkSync(path.join(RAIZ, 'src'), path.join(pasta, 'src'), 'dir');
    fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ timeoutEsperaMinutos: 1, warmupMinutos: 0.05, keepAliveSegundos: 30, conflitosReserva: 'avisar', notificacao: { ativa: false, ntfyTopic: 'x', timeoutMs: 1000 }, ...extra }));
    return pasta;
}

/** @param {string} pasta @param {Record<string, string>} env @returns {Promise<{ codigo: number | null, saida: string, avisos: string }>} */
function correr(pasta, env) {
    return new Promise(resolve => {
        const filho = spawn(process.execPath, [CORRER], { cwd: pasta, env: { ...process.env, SESSAO_TOKEN: '', AGENDADOR_LOCK_PATH: '', SESSAO_LOCK_PATH: '', AGENDADOR_ESTADO_PATH: '', INFORESTUDANTE_USER: 'ensaio', INFORESTUDANTE_PASS: 'ensaio', HEADLESS: 'true', DRY_RUN: 'true', VIGIA_DIARIA: 'false', INFORESTUDANTE_HEARTBEAT_URL: '', ...env } });
        let saida = '';
        filho.stdout.on('data', d => { saida += d; });
        filho.stderr.on('data', d => { saida += d; });
        filho.on('close', codigo => { let avisos = ''; try { avisos = fs.readFileSync(path.join(pasta, 'avisos.txt'), 'utf8'); } catch { /* sem avisos */ } resolve({ codigo, saida, avisos }); });
    });
}

test('R545: com as verificações verdadeiras, o agendador passa os pontos de controlo e inscreve (em simulação), sem heartbeat e com os avisos desligados', { timeout: 180000 }, async () => {
    const { mock, base } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    const pasta = pastaDeTeste({ ...horaDeCoimbra(27_000), unidadesCurriculares: [{ nome: 'Análise Matemática I', opcoes: ['TP1', 'TP2'] }] });
    try {
        const r = await correr(pasta, { MOCK_BASE_URL: base, TESTE_ANTECEDENCIAS: '25500,5500,1200', TESTE_PUSH: 'falha', PATH: '/usr/bin:/bin:/usr/sbin:/sbin' }); // o PATH com que o launchd arranca o agendador: sem o `npm`
        assert.doesNotMatch(r.saida, /O agendador está em execução/, 'as verificações do próprio agendador não se recusam a si mesmas');
        assert.match(r.saida, /inscrever\.js terminou normalmente\./, r.saida.slice(-3000));
        assert.match(r.saida, /Análise Matemática I: sucesso \(TP1, simulado\)/);
        assert.match(r.avisos, /T-60: VERDE/);
        assert.equal(JSON.parse(fs.readFileSync(path.join(pasta, 'agendador.estado.json'), 'utf8')).fase, 'terminado');
        assert.equal(r.codigo, 0);
        assert.deepEqual(['agendador.lock', 'sessao.lock'].filter(f => fs.existsSync(path.join(pasta, f))), []);
    } finally { mock.kill(); fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('R545: arrancado depois da hora H, ainda dentro da janela, inscreve logo em vez de desistir', { timeout: 180000 }, async () => {
    const { mock, base } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    const pasta = pastaDeTeste({ ...horaDeCoimbra(-15_000), unidadesCurriculares: [{ nome: 'Análise Matemática I', opcoes: ['TP1'] }] });
    try {
        const r = await correr(pasta, { MOCK_BASE_URL: base });
        assert.match(r.saida, /Análise Matemática I: sucesso \(TP1, simulado\)/, r.saida.slice(-3000));
        assert.equal(r.codigo, 0);
    } finally { mock.kill(); fs.rmSync(pasta, { recursive: true, force: true }); }
});
