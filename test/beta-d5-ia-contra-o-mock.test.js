'use strict';
// Beta D5 (U14 da R440): o iA de ponta a ponta contra o mock, como a CLI o corre: `--listar`, `--ucs … --preferencias …` e `--aplicar --hora-h …`.
// Antes, o mock gerado não tinha a forma que o leitor espera (o cabeçalho «Nome - código», a caixa do horário com o id da turma, as vagas e o
// código da UC no feed): a proposta saía sempre vazia («a página da UC não abriu»). SÓ contra o mock (regra 1), numa pasta temporária: o
// autopiloto escreve lá a sessão, a proposta e o config, nunca na raiz do projeto. Com DRY_RUN=true no ambiente; o autopiloto nunca grava.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { arrancarMock } = require('./ajudas/mock');
const { pastaDosBrowsers, chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');

const RAIZ = path.join(__dirname, '..');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d5-'));
/** @type {import('node:child_process').ChildProcess | undefined} */
let mock;
/** @type {NodeJS.ProcessEnv} */
let env = {};

test.before(async () => {
    const arrancado = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } }); // R488: espera pelo mock
    mock = arrancado.mock;
    const porta = arrancado.porta;
    env = { PATH: process.env.PATH, HOME: pasta, DRY_RUN: 'true', HEADLESS: 'true', MOCK_BASE_URL: `http://localhost:${porta}`, INFORESTUDANTE_USER: 'qualquer', INFORESTUDANTE_PASS: 'qualquer', PLAYWRIGHT_BROWSERS_PATH: pastaDosBrowsers() }; // R482: o HOME é outro, os browsers ficam no verdadeiro
});
test.after(() => {
    if (mock) mock.kill();
    fs.rmSync(pasta, { recursive: true, force: true });
});

const correr = (/** @type {string[]} */ argumentos) => spawnSync(process.execPath, [path.join(RAIZ, 'src', 'autopiloto-cli.js'), ...argumentos], { cwd: pasta, env, encoding: 'utf8', timeout: 90000 });

test('D5: o iA contra o mock lista as UCs, propõe turmas com horário para todas, e o «sim» escreve a configuração com a hora H', { timeout: 240000 }, (t) => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const lista = correr(['--listar']);
    assert.equal(lista.status, 0, lista.stdout + lista.stderr);
    const codigos = [...lista.stdout.matchAll(/^UC (\d{8}) /gm)].map(m => m[1]);
    assert.equal(codigos.length, 5, lista.stdout);

    const proposta = correr(['--ucs', codigos.join(','), '--preferencias', 'livres=;periodo=qualquer;almoco=sim;buracos=sim']);
    assert.equal(proposta.status, 0, proposta.stdout + proposta.stderr);
    const texto = proposta.stdout;
    assert.doesNotMatch(texto, /Nenhuma UC com turmas/, texto);
    assert.match(texto, /Proposta escrita em /, texto);
    assert.doesNotMatch(texto, /UCs? de fora/, texto); // as 5 têm turmas e horário
    const escolhas = texto.split('\n').filter(l => /^\S.*\s(TP|PL)\d*: (TP|PL)\d+\s+\(/.test(l));
    assert.equal(escolhas.length, 6, texto); // 5 UCs; a de Tecnologias tem PL e TP
    assert.ok(escolhas.every(l => !/sem horário/.test(l)), texto);
    assert.ok(!escolhas.some(l => /Estruturas Discretas TP: TP2\b/.test(l)), 'TP2 de Estruturas Discretas não tem vagas');
    assert.match(texto, /DIFF \+ /, texto);

    const aplicar = correr(['--aplicar', '--hora-h', '2099-02-03 10:00']);
    assert.equal(aplicar.status, 0, aplicar.stdout + aplicar.stderr);
    assert.match(aplicar.stdout, /Config escrito\. Cópia anterior: nenhuma\./);
    assert.match(aplicar.stdout, /Hora H escrita: 2099-02-03 10:00\./);
    const config = JSON.parse(fs.readFileSync(path.join(pasta, 'config.json'), 'utf8'));
    assert.equal(config.diaExecucao, '2099-02-03');
    assert.equal(config.unidadesCurriculares.length, 5);
    assert.ok(config.preferenciasHorario?.almocoLivre, 'as preferências do passo vão com o «sim»');
});

test('D5: com MOCK_UNIVERSO o mock serve um universo sintético, e o iA lê-o e propõe uma turma por UC e tipo, sem nenhuma de fora', { timeout: 240000 }, async (t) => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const { gerarUniverso } = require('../mock/universo');
    const SEED = 12; // 4 UCs, 8 tipos de turma (um deles «T/TP», D6), com solução sem sobreposições
    const { mock: outro, porta } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_UNIVERSO: String(SEED) } }); // R488
    try {
        const envU = { ...env, MOCK_BASE_URL: `http://localhost:${porta}` };
        const corre = (/** @type {string[]} */ a) => spawnSync(process.execPath, [path.join(RAIZ, 'src', 'autopiloto-cli.js'), ...a], { cwd: pasta, env: envU, encoding: 'utf8', timeout: 90000 });
        const universo = gerarUniverso(SEED);
        const lista = corre(['--listar']);
        const codigos = [...lista.stdout.matchAll(/^UC (\d{8}) /gm)].map(m => m[1]);
        assert.equal(codigos.length, universo.length, lista.stdout + lista.stderr);
        const proposta = corre(['--ucs', codigos.join(',')]);
        assert.equal(proposta.status, 0, proposta.stdout + proposta.stderr);
        const escolhas = proposta.stdout.split('\n').filter(l => /^UC Sintética \S+ [A-Z]+(?:\/[A-Z]+)*: [A-Z]+(?:\/[A-Z]+)*\d+\s+\(/.test(l));
        assert.equal(escolhas.length, universo.reduce((n, uc) => n + uc.tabelas.length, 0), proposta.stdout);
        assert.doesNotMatch(proposta.stdout, /UCs? de fora|Nenhuma UC/, proposta.stdout);
        assert.match(proposta.stdout, /Proposta escrita em /);
    } finally {
        outro.kill();
    }
});

test('D7: com um universo sem horário possível, o iA recusa e diz que é inevitável; com --aceitar-sobreposicoes escreve a proposta e lista-as', { timeout: 240000 }, async (t) => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const SEED = 327; // 4 UCs, uma sobreposição inevitável (era a 68 até a R482 tirar o sort aleatório do gerador)
    const { mock: outro, porta } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_UNIVERSO: String(SEED) } }); // R488
    const pastaD7 = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d7-'));
    try {
        const envU = { ...env, HOME: pastaD7, MOCK_BASE_URL: `http://localhost:${porta}` };
        const corre = (/** @type {string[]} */ a) => spawnSync(process.execPath, [path.join(RAIZ, 'src', 'autopiloto-cli.js'), ...a], { cwd: pastaD7, env: envU, encoding: 'utf8', timeout: 90000 });
        const codigos = [...corre(['--listar']).stdout.matchAll(/^UC (\d{8}) /gm)].map(m => m[1]);
        assert.equal(codigos.length, 4);
        const sem = corre(['--ucs', codigos.join(',')]);
        assert.equal(sem.status, 1, sem.stdout + sem.stderr); // uma proposta recusada sai com 1, como antes da D7
        assert.match(sem.stdout, /Não há nenhuma combinação sem sobreposições\./, sem.stdout);
        assert.doesNotMatch(sem.stdout, /Proposta escrita em /, sem.stdout);
        assert.equal(fs.existsSync(path.join(pastaD7, 'config.proposto.json')), false);
        const com = corre(['--ucs', codigos.join(','), '--aceitar-sobreposicoes']);
        assert.equal(com.status, 0, com.stdout + com.stderr);
        assert.match(com.stdout, /^Sobreposição aceite: UC Sintética 327-\d \S+ × UC Sintética 327-\d \S+: /m, com.stdout);
        assert.match(com.stdout, /Proposta escrita em /, com.stdout);
        assert.equal(fs.existsSync(path.join(pastaD7, 'config.proposto.json')), true);
    } finally {
        outro.kill();
        fs.rmSync(pastaD7, { recursive: true, force: true });
    }
});

test('D8: `npm run compatibilidade` contra o mock escreve o relatório em outputs/, sem os nomes nem os códigos das UCs, e não escreve a proposta', { timeout: 240000 }, (t) => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const lista = correr(['--listar']);
    const ucs = [...lista.stdout.matchAll(/^UC (\d{8}) (.+)$/gm)].map(m => ({ codigo: m[1], nome: m[2].trim() }));
    assert.equal(ucs.length, 5, lista.stdout);
    const pastaD8 = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d8-'));
    // R494: no Linux o Chromium guarda a cache dele em $XDG_CACHE_HOME (por omissão ~/.cache, aqui a pasta do teste); vai para fora, para
    // a verificação de que o relatório só escreve em outputs/ olhar só para o que o Sniper escreve (visto no CI, que agora tem o browser).
    const xdg = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d8-xdg-'));
    try {
        const casa = path.join(xdg, 'casa'); // R566: um computador ligado a uma conta de beta tester; responde «não», nada sai
        fs.mkdirSync(path.join(casa, '.config', 'sniper'), { recursive: true });
        fs.writeFileSync(path.join(casa, '.config', 'sniper', 'acesso.json'), JSON.stringify({ canal: 'beta', token: 'x'.repeat(32) }));
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', 'compatibilidade-cli.js')], { input: 'não\n', cwd: pastaD8, env: { ...env, HOME: casa, XDG_CACHE_HOME: path.join(xdg, 'cache'), XDG_CONFIG_HOME: path.join(xdg, 'config') }, encoding: 'utf8', timeout: 90000 });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        const saidas = path.join(pastaD8, 'outputs');
        const ficheiro = fs.readdirSync(saidas).find(f => /^compatibilidade-\d{4}-\d{2}-\d{2}\.txt$/.test(f));
        assert.ok(ficheiro, r.stdout);
        const texto = fs.readFileSync(path.join(saidas, String(ficheiro)), 'utf8');
        assert.match(texto, /^UCs na lista: 5; com página lida: 5; sem turmas: 0\.$/m);
        assert.match(texto, /Formas de turma que o sniper não conhece: nenhuma\./);
        for (const uc of ucs) assert.ok(!texto.includes(uc.nome) && !texto.includes(uc.codigo), 'o relatório tem uma UC do aluno');
        assert.match(r.stdout, /Relatório escrito em .*compatibilidade-/);
        assert.match(r.stdout, /"compatibilidade\.txt": "Relatório de compatibilidade[\s\S]*Escreve «sim» para enviar[\s\S]*Nada foi enviado\./);
        assert.deepEqual(fs.readdirSync(pastaD8).sort(), ['ao-vivo.json', 'outputs'], 'o relatório só escreve em outputs/ e no canal ao vivo (R567); nem a proposta, nem a configuração');
    } finally {
        fs.rmSync(pastaD8, { recursive: true, force: true });
        fs.rmSync(xdg, { recursive: true, force: true });
    }
});
