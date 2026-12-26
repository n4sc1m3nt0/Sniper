'use strict';
// Beta F1 (decisão 5 da R440): `npm run medir-abertura` mede, SÓ contra o mock local, quanto tempo passa da abertura das inscrições até o bot ter cada UC
// pronta a gravar (em simulação: a checkbox marcada e o «[DRY RUN] Não cliquei»). Corre o mock e o `inscrever.js` a sério, numa pasta temporária com uma
// configuração própria; nunca o site real (o endereço é sempre o do mock em 127.0.0.1), nunca grava (DRY_RUN=true no ambiente do filho, que não herda o
// teu), nunca lê nem toca na tua configuração, no `.env`, na sessão ou no estado.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromiumInstalado, SEM_CHROMIUM } = require('./ajudas/browsers');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { medicoesDoRegisto, resumoDasCorridas, linhasDoRelatorio, ambienteDoBot, UCS_DO_MOCK, correrUmaVez, mediana, acabar } = require('../src/medir-abertura');

const T = ms => new Date(Date.UTC(2027, 1, 15, 11, 0, 0) + ms).toISOString();
const ABRE = Date.UTC(2027, 1, 15, 11, 0, 0);
const REGISTO = [
    `${T(-500)}   [Análise Matemática I] Inscrições ainda fechadas.`,
    `${T(300)}   [Análise Matemática I] Coluna "Inscrever" detetada! A tentar inscrever...`,
    `${T(380)}   [Análise Matemática I] A tentar a turma TP1...`,
    `${T(520)}   Selecionei a checkbox de "Inscrever" da turma "TP1" (confirmado: só esta está marcada na tabela).`,
    `${T(560)}   [DRY RUN] Não cliquei realmente em "Gravar".`,
    `${T(1100)}   [Estruturas Discretas] Coluna "Inscrever" detetada! A tentar inscrever...`,
    `${T(1120)}   [Estruturas Discretas] Coluna "Inscrever" detetada! A tentar inscrever...`,
    `${T(1150)}   [Estruturas Discretas] A tentar a turma TP1...`,
    `${T(1280)}   [DRY RUN] Não cliquei realmente em "Gravar".`,
    'uma linha sem hora',
    `${T(1300)}   [Introdução à Programação e Resolução de Problemas] Inscrições ainda fechadas.`
];
const UCS = ['Análise Matemática I', 'Estruturas Discretas', 'Introdução à Programação e Resolução de Problemas'];

test('F1: do registo sai, por UC, quando foi detetada e quando ficou pronta a gravar; a que não chegou fica a null', () => {
    const m = medicoesDoRegisto(REGISTO, UCS);
    assert.deepEqual(m, [
        { uc: UCS[0], detetadaEm: ABRE + 300, prontaEm: ABRE + 560 },
        { uc: UCS[1], detetadaEm: ABRE + 1100, prontaEm: ABRE + 1280 },
        { uc: UCS[2], detetadaEm: null, prontaEm: null }
    ]);
});

test('F1: o «[DRY RUN]» conta para a última UC que se estava a tentar, e só o primeiro de cada UC', () => {
    const m = medicoesDoRegisto([
        `${T(100)}   [A] A tentar a turma TP1...`, `${T(200)}   [DRY RUN] Não cliquei realmente em "Gravar".`,
        `${T(900)}   [DRY RUN] Não cliquei realmente em "Gravar".`
    ], ['A']);
    assert.equal(m[0].prontaEm, ABRE + 200);
    assert.equal(m[0].detetadaEm, null);
});

test('F1: a mediana e o resumo de várias corridas, em ms depois da abertura de cada uma', () => {
    assert.equal(mediana([3, 1, 2]), 2);
    assert.equal(mediana([4, 1, 2, 3]), 2.5);
    assert.equal(mediana([]), null);
    const r = resumoDasCorridas([
        { aberturaMs: ABRE, medicoes: medicoesDoRegisto(REGISTO, UCS) },
        { aberturaMs: ABRE + 10_000, medicoes: [{ uc: UCS[0], detetadaEm: ABRE + 10_500, prontaEm: ABRE + 10_700 }, { uc: UCS[1], detetadaEm: null, prontaEm: null }, { uc: UCS[2], detetadaEm: null, prontaEm: null }] }
    ], UCS);
    assert.deepEqual(r.porUc[0], { uc: UCS[0], detetada: 400, pronta: 630, corridas: 2 });
    assert.deepEqual(r.porUc[1], { uc: UCS[1], detetada: 1100, pronta: 1280, corridas: 1 });
    assert.deepEqual(r.porUc[2], { uc: UCS[2], detetada: null, pronta: null, corridas: 0 });
    assert.equal(r.corridas, 2);
    assert.equal(r.todasProntas, null, 'numa corrida faltou uma UC');
    const A = { uc: 'A', detetadaEm: ABRE + 100, prontaEm: ABRE + 200 };
    const meia = resumoDasCorridas([{ aberturaMs: ABRE, medicoes: [A] }, { aberturaMs: ABRE, medicoes: [{ uc: 'A', detetadaEm: null, prontaEm: null }] }], ['A']);
    assert.equal(meia.todasProntas, null, 'uma corrida completa e outra não: não há «todas prontas»');
});

test('F1: o relatório diz o que se mediu, em ms, e que foi só contra o mock e em simulação', () => {
    const r = resumoDasCorridas([{ aberturaMs: ABRE, medicoes: [{ uc: 'A', detetadaEm: ABRE + 300, prontaEm: ABRE + 560 }] }], ['A']);
    const texto = linhasDoRelatorio(r, { versao: '2.0.467', hoje: '2027-02-15' }).join('\n');
    assert.match(texto, /mock/);
    assert.match(texto, /simulação/);
    assert.match(texto, /UC 1 .*detetada \+300 ms.*pronta a gravar \+560 ms/);
    assert.match(texto, /Todas prontas: \+560 ms/);
    assert.match(texto, /2\.0\.467/);
    const falta = linhasDoRelatorio(resumoDasCorridas([{ aberturaMs: ABRE, medicoes: [{ uc: 'A', detetadaEm: null, prontaEm: null }] }], ['A']), { versao: 'x', hoje: 'y' }).join('\n');
    assert.match(falta, /UC 1 .*não chegou/);
});

test('F1: o ambiente do bot é mínimo e seguro: simulação, mock em 127.0.0.1, credenciais falsas; nada do teu ambiente passa', () => {
    const pasta = '/tmp/x';
    const env = ambienteDoBot({ porta: 4567, alvoMs: 123, pasta, base: { PATH: '/bin', HOME: '/h', DRY_RUN: 'false', INFORESTUDANTE_USER: 'real', INFORESTUDANTE_PASS: 'real', NTFY_TOPIC: 'segredo', PLAYWRIGHT_BROWSERS_PATH: '/pw' } });
    assert.equal(env.DRY_RUN, 'true');
    assert.equal(env.HEADLESS, 'true');
    assert.equal(env.MOCK_BASE_URL, 'http://127.0.0.1:4567');
    assert.notEqual(env.INFORESTUDANTE_USER, 'real');
    assert.notEqual(env.INFORESTUDANTE_PASS, 'real');
    assert.equal(env.NTFY_TOPIC, undefined);
    assert.equal(env.INFORESTUDANTE_ALVO_EPOCH_MS, '123');
    assert.equal(env.PATH, '/bin');
    assert.equal(env.PLAYWRIGHT_BROWSERS_PATH, '/pw');
    for (const k of ['ESTADO_PATH', 'AGENDADOR_LOCK_PATH', 'SESSAO_LOCK_PATH']) assert.ok(env[k].startsWith(pasta), `${k} fica na pasta temporária`);
});

test('F1 contra o mock, a sério: as três UCs ficam prontas a gravar, depois da abertura e em poucos segundos; nada fica no projeto', { timeout: 120_000 }, async (t) => {
    if (!chromiumInstalado()) { t.skip(SEM_CHROMIUM); return; }
    const antes = fs.readdirSync(path.join(__dirname, '..')).sort();
    const r = await correrUmaVez({ atrasoMs: 4000, ucs: UCS_DO_MOCK });
    assert.ok(r.aberturaMs > 0);
    assert.equal(r.medicoes.length, UCS_DO_MOCK.length);
    for (const m of r.medicoes) {
        assert.ok(m.prontaEm !== null, `${m.uc}: não chegou a ficar pronta`);
        assert.ok(m.prontaEm >= r.aberturaMs, `${m.uc}: pronta antes da abertura?`);
        assert.ok(m.prontaEm - r.aberturaMs < 15_000, `${m.uc}: demorou ${m.prontaEm - r.aberturaMs} ms`);
    }
    assert.match(r.registo.join('\n'), /Modo: SIMULAÇÃO/);
    assert.doesNotMatch(r.registo.join('\n'), /GRAVAÇÃO REAL/);
    assert.deepEqual(fs.readdirSync(path.join(__dirname, '..')).sort(), antes, 'nada novo na raiz do projeto');
    assert.equal(fs.existsSync(r.pasta), false, 'a pasta temporária foi apagada');
});

test('R550: antes de apagar a pasta espera que o processo acabe mesmo, por muito que demore a escrever; a um que não obedece, mata-o', { timeout: 30_000 }, async () => {
    const { spawn } = require('node:child_process');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r550-acabar-'));
    const lancar = async (/** @type {string} */ codigo) => {
        const filho = spawn(process.execPath, ['-e', `${codigo}; setInterval(() => {}, 1000); console.log('pronto')`], { cwd: pasta });
        await new Promise(r => filho.stdout.once('data', r));
        return filho;
    };
    try {
        await acabar(await lancar("process.on('SIGTERM', () => setTimeout(() => { require('fs').writeFileSync('tarde.txt', 'x'); process.exit(0); }, 900))"));
        assert.ok(fs.existsSync(path.join(pasta, 'tarde.txt')), 'esperou pelo que ele ainda ia escrever');
        const teimoso = await lancar("process.on('SIGTERM', () => {})");
        await acabar(teimoso, 300);
        assert.equal(teimoso.signalCode, 'SIGKILL');
        await acabar(teimoso); // já acabou: não fica à espera
        await acabar(null);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('F1: o script do package.json existe e o --vezes fica entre 1 e 10 (3 por omissão)', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    assert.equal(pkg.scripts['medir-abertura'], 'node src/medir-abertura-cli.js');
    const { vezesDe } = require('../src/medir-abertura-cli');
    assert.equal(vezesDe([]), 3);
    assert.equal(vezesDe(['--vezes', '5']), 5);
    for (const mau of ['0', '11', 'x', '2.5']) assert.equal(vezesDe(['--vezes', mau]), 3, mau);
    assert.ok(os.tmpdir());
});
