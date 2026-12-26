'use strict';
// R547: a leitura da vigia diária com o browser. SÓ contra o mock (regra 1), numa pasta temporária. Num ficheiro à parte porque o endereço do site fica
// decidido quando `src/login.js` se carrega.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');
const { arrancarMock } = require('./ajudas/mock');

test('contra o mock: inscrições já abertas antes da hora H avisam; uma leitura presa larga o browser', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r547-vigia-'));
    const antes = process.cwd();
    const { mock, porta } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    // um servidor que aceita o pedido e nunca responde
    const mudo = http.createServer(() => {}).listen(0, '127.0.0.1');
    await new Promise(r => mudo.once('listening', r));
    process.chdir(pasta);
    try {
        const { vigiarComBrowser } = require('../src/vigiaDiaria');
        const env = base => ({ ...process.env, HEADLESS: 'true', INFORESTUDANTE_USER: 'qualquer', INFORESTUDANTE_PASS: 'qualquer', MOCK_BASE_URL: base });
        process.env.MOCK_BASE_URL = `http://localhost:${porta}`;
        const config = { diaExecucao: '2099-02-15', horaExecucao: '11:00:00', unidadesCurriculares: [{ nome: 'Análise Matemática I', opcoes: ['TP1'] }] };
        const [problemas, preso] = await Promise.all([
            vigiarComBrowser(config, { env: env(`http://localhost:${porta}`) }),
            vigiarComBrowser(config, { env: env(`http://127.0.0.1:${/** @type {any} */ (mudo.address()).port}`), limiteMs: 1500 }).then(() => 'acabou', erro => erro.message)
        ]);
        assert.deepEqual(problemas.map(p => p.motivo), ['ja-aberta']);
        assert.match(preso, /tempo limite/);
    } finally {
        process.chdir(antes);
        mock.kill();
        mudo.closeAllConnections();
        mudo.close();
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
