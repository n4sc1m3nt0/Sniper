const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');

/** C5.1a-2 e C5.1a-3 (N2): as ferramentas que abrem o site com a conta do `.env`; recusam-se com a sessão ocupada, sem browser nem rede. */
for (const ferramenta of ['exportarPagina', 'otimizar', 'verificar', 'deriva', 'preflight', 'testarFluxoSemelhante']) {
    test(`N2: ${ferramenta} recusa-se quando a sessão da conta está ocupada por outro processo`, () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-sessao-ferr-'));
        try {
            fs.writeFileSync(path.join(dir, 'sessao.lock'), `${JSON.stringify({ pid: process.ppid, token: 'do-outro' })}\n`);
            /** @type {NodeJS.ProcessEnv} */
            const env = { ...process.env, SESSAO_LOCK_PATH: path.join(dir, 'sessao.lock'), AGENDADOR_LOCK_PATH: path.join(dir, 'agendador.lock'), MOCK_BASE_URL: 'http://127.0.0.1:9' };
            delete env.SESSAO_TOKEN;
            const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', `${ferramenta}.js`)], { env, cwd: dir, encoding: 'utf8', timeout: 60_000 });
            assert.notEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
            assert.match(r.stderr, /segunda sessão/);
            assert.deepEqual(fs.readdirSync(dir).sort(), ['sessao.lock'], 'não escreveu nada');
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });

    test(`N2: ${ferramenta} recusa-se com o agendador ativo`, () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-sessao-ferr-'));
        try {
            fs.writeFileSync(path.join(dir, 'agendador.lock'), `${JSON.stringify({ pid: process.ppid, token: 'x' })}\n`);
            /** @type {NodeJS.ProcessEnv} */
            const env = { ...process.env, SESSAO_LOCK_PATH: path.join(dir, 'sessao.lock'), AGENDADOR_LOCK_PATH: path.join(dir, 'agendador.lock'), MOCK_BASE_URL: 'http://127.0.0.1:9' };
            delete env.SESSAO_TOKEN;
            const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', `${ferramenta}.js`)], { env, cwd: dir, encoding: 'utf8', timeout: 60_000 });
            assert.notEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
            assert.match(r.stderr, /agendador está em execução/);
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });
}
