'use strict';
// C3 (decisão 10): a leitura da vigia diária com o browser (`vigiarComBrowser`), de ponta a ponta contra o mock: login, lista, a página de cada
// UC do ciclo e o contrato. SÓ contra o mock (regra 1), numa pasta temporária (nunca lê um auth.json verdadeiro), A vigia não tem código
// que marque caixas ou clique em «Gravar»; isso guarda-se pela leitura do código, não aqui.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { arrancarMock } = require('./ajudas/mock');

/** @type {import('node:child_process').ChildProcess | undefined} */
let mock;
const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c3-'));
test.before(async () => {
    const arrancado = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } }); // R488: espera pelo mock
    mock = arrancado.mock;
    const porta = arrancado.porta;
    process.env.MOCK_BASE_URL = `http://localhost:${porta}`;
    process.chdir(pasta);
});
test.after(() => {
    if (mock) mock.kill();
    process.chdir(cwdAntes);
    fs.rmSync(pasta, { recursive: true, force: true });
});

test('C3 no mock: lê só as UCs do ciclo, diz a turma que não existe, e aceita «Sem vagas»', { timeout: 60000 }, async (t) => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const { vigiarComBrowser } = require('../src/vigiaDiaria');
    const ucs = [
        { nome: 'Análise Matemática I', opcoes: ['TP2', 'TP9'] },
        { nome: 'Estruturas Discretas', opcoes: ['TP2', 'TP1'] }, // TP2 está «Sem vagas» no mock
        { nome: 'UC que não está no ciclo', opcoes: ['TP1'] }
    ];
    /** @type {string[]} */
    const linhas = [];
    const problemas = await vigiarComBrowser({ unidadesCurriculares: ucs }, {
        nomes: ['Análise Matemática I', 'Estruturas Discretas'],
        env: { ...process.env, HEADLESS: 'true', INFORESTUDANTE_USER: 'qualquer', INFORESTUDANTE_PASS: 'qualquer' },
        log: l => linhas.push(l)
    });
    assert.deepEqual(problemas, [{ indice: 0, nome: 'Análise Matemática I', turma: 'TP9', motivo: 'turma-nao-encontrada' }]);
    assert.ok(linhas.some(l => /Análise Matemática I — página inscricoes_abertas/.test(l)), linhas.join('\n'));
    assert.ok(!linhas.some(l => /UC que não está no ciclo/.test(l)));
});
