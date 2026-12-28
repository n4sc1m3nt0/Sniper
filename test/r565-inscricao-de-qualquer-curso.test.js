'use strict';
// R565 (D496, D497): do princípio ao fim com cursos que não são o de origem do projeto, SÓ contra o mock (regra 1): o iA lê a lista e as páginas,
// propõe, escreve a configuração, e a inscrição grava essas turmas. Códigos sem número, com espaço, com ponto; códigos de cadeira com letras;
// aulas à noite e ao fim de semana.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { arrancarMock } = require('./ajudas/mock');
const { pastaDosBrowsers, chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');
const { CURSOS, paginasDoCurso } = require('./ajudas/cursos');
const { montarRetrato } = require('../src/retrato');
const { universoDoRetrato } = require('../src/universoDoRetrato');

const RAIZ = path.join(__dirname, '..');

test('R565: o iA propõe e a inscrição grava uma turma de cada tipo, com códigos de qualquer feitio', { timeout: 240000 }, async t => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const curso = [...CURSOS.codigos, ...CURSOS.posLaboral];
    const universo = universoDoRetrato(montarRetrato(paginasDoCurso(curso))).map((uc, i) => ({ ...uc, codigo: i === 1 ? 'LET1023' : curso[i].codigo }));
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r565-e2e-'));
    const ficheiro = path.join(pasta, 'universo.json');
    fs.writeFileSync(ficheiro, JSON.stringify(universo));
    const { mock, porta, saida } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_UNIVERSO_FICHEIRO: ficheiro } });
    const cwdAntes = process.cwd();
    let browser;
    try {
        const base = `http://localhost:${porta}`;
        const env = { PATH: process.env.PATH, HOME: pasta, DRY_RUN: 'true', HEADLESS: 'true', MOCK_BASE_URL: base, INFORESTUDANTE_USER: 'x', INFORESTUDANTE_PASS: 'x', PLAYWRIGHT_BROWSERS_PATH: pastaDosBrowsers() };
        const correr = (/** @type {string[]} */ a) => spawnSync(process.execPath, [path.join(RAIZ, 'src', 'autopiloto-cli.js'), ...a], { cwd: pasta, env, encoding: 'utf8', timeout: 90000 });
        const lista = correr(['--listar']);
        const codigos = [...lista.stdout.matchAll(/^UC (\S+) /gm)].map(m => m[1]);
        assert.deepEqual(codigos, universo.map(u => u.codigo), lista.stdout + lista.stderr);
        const proposta = correr(['--ucs', codigos.join(','), '--preferencias', 'livres=;periodo=qualquer;almoco=nao;buracos=nao']);
        assert.equal(proposta.status, 0, proposta.stdout + proposta.stderr);
        assert.doesNotMatch(proposta.stdout, /de fora/);
        const aplicar = correr(['--aplicar', '--hora-h', '2099-02-03 10:00']);
        assert.equal(aplicar.status, 0, aplicar.stdout + aplicar.stderr);
        const { validarConfig } = require('../src/config');
        const config = validarConfig(JSON.parse(fs.readFileSync(path.join(pasta, 'config.json'), 'utf8')));
        assert.equal(config.unidadesCurriculares.length, curso.length);

        process.env.MOCK_BASE_URL = base;
        process.env.DRY_RUN = 'false'; // só o mock: nunca o site real
        process.chdir(pasta);
        const { executarInscricao, fecharResultado } = require('../src/inscrever');
        const { carregarEstado } = require('../src/estado');
        const { loginAutomatico, irParaListaDeInscricoes } = require('../src/login');
        const { entrarNaPaginaDaUC, garantirNaListaDeInscricoes, turmasNaLista } = require('../src/nucleo');
        const { codigosNoTexto } = require('../src/turmaNaLista');
        const caminho = path.join(pasta, 'estado.json');
        browser = await require('playwright').chromium.launch();
        const page = await browser.newPage();
        await loginAutomatico(page, 'x', 'x');
        await irParaListaDeInscricoes(page);
        /** @type {string[]} */
        const registo = [];
        for (const volta of [1, 2]) { // a segunda volta já as encontra na lista: confirma e não grava outra vez
            fs.rmSync(caminho, { force: true });
            const ciclo = { estado: carregarEstado(caminho), caminho }; // como num computador novo: só a lista diz o que já está
            for (const uc of config.unidadesCurriculares) {
                await garantirNaListaDeInscricoes(page, () => {});
                assert.ok(await entrarNaPaginaDaUC(page, uc, () => {}), uc.nome);
                const r = await executarInscricao(page, uc, (/** @type {string} */ m) => registo.push(m), {}, /** @type {any} */ (ciclo));
                fecharResultado(/** @type {any} */ (ciclo), r);
                assert.equal(r.sucesso, true, `volta ${volta}, ${uc.nome}: ${JSON.stringify(r)}\n${registo.join('\n')}`);
            }
            assert.equal((saida().match(/gravou/g) || []).length, curso.length, `volta ${volta}: uma gravação por cadeira`);
        }
        await garantirNaListaDeInscricoes(page, () => {});
        for (const uc of config.unidadesCurriculares) {
            const naLista = codigosNoTexto(await turmasNaLista(page, uc), uc.opcoes);
            const pedidas = uc.perfis ? Object.values(uc.perfis).map((/** @type {any} */ l) => l[0]) : [uc.opcoes[0]];
            assert.deepEqual([...naLista].sort(), [...pedidas].sort(), uc.nome);
        }
    } finally {
        if (browser) await browser.close();
        process.env.DRY_RUN = 'true';
        process.chdir(cwdAntes);
        mock.kill();
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
