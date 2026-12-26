'use strict';
// R545 (D470, D471): as peças que fazem o agendador não desistir antes do fim da janela. O caminho inteiro está em `r545-agendador-ate-ao-fim` e em
// `c54h1-agendador-main-contra-o-mock`; aqui está cada decisão, sozinha.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { spawnSync } = require('node:child_process');
const { instanteDeCoimbra } = require('../src/ciclos');
const { caminhoDoNode, caminhoEstavelDoNode } = require('../src/caminhoDoNode');
const { fimDoCiclo, pausaAntesDeRelancar, credenciaisDoDisco } = require('../src/cicloAgendado');
const { melhorSincronizacao } = require('../src/calibracao');
const { correrInscrever } = require('../src/correrInscrever');
const { faltasDoLogin } = require('../src/preflight');
const { problemasGraves } = require('../src/contrato-cli');
const { loginAutomatico, loginFoiRecusado } = require('../src/login');
const { avisarParagem, criarLog, esperarAte } = require('../src/agendar');
const { tomarSessao, anotarFilhoDaSessao, filhoOrfaoDaSessao, recusarSeAgendadorAtivo } = require('../src/lock');

const RAIZ = path.join(__dirname, '..');
const SEG = 1000;
const MIN = 60 * SEG;

/** @param {(pasta: string) => any} corpo */
async function emPasta(corpo) {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r545-'));
    try { return await corpo(pasta); } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}
/** @param {Record<string, string | undefined>} valores @param {() => any} corpo */
async function comAmbiente(valores, corpo) {
    const antes = Object.fromEntries(Object.keys(valores).map(k => [k, process.env[k]]));
    const por = (/** @type {Record<string, string | undefined>} */ v) => { for (const [k, x] of Object.entries(v)) { if (x === undefined) delete process.env[k]; else process.env[k] = x; } };
    por(valores);
    try { return await corpo(); } finally { por(antes); }
}

// ---------- a hora de Coimbra ----------

test('D471: a hora H é a de Portugal continental, no inverno e no verão, em qualquer fuso do computador', () => {
    const codigo = `const { instanteDeCoimbra: i } = require('./src/ciclos'); const { calcularAlvo } = require('./src/agendar');
        console.log(JSON.stringify([i('2027-02-15', '10:00'), i('2027-07-15', '10:00:30'), calcularAlvo({ diaExecucao: '2027-02-15', horaExecucao: '10:00', unidadesCurriculares: [] })]));`;
    for (const TZ of ['Europe/Lisbon', 'Atlantic/Azores', 'Europe/Madrid', 'America/Sao_Paulo']) {
        const r = spawnSync(process.execPath, ['-e', codigo], { cwd: RAIZ, env: { ...process.env, TZ }, encoding: 'utf8' });
        assert.deepEqual(JSON.parse(r.stdout), ['2027-02-15T10:00:00.000Z', '2027-07-15T09:00:30.000Z', '2027-02-15T10:00:00.000Z'], TZ);
    }
});

test('D471: a hora que se salta na mudança para o verão não existe; a que se repete no outono existe', () => {
    assert.equal(instanteDeCoimbra('2027-03-28', '01:30'), null);
    assert.equal(instanteDeCoimbra('2027-03-28', '02:30')?.toISOString(), '2027-03-28T01:30:00.000Z');
    assert.ok(instanteDeCoimbra('2027-10-31', '01:30'));
    assert.equal(instanteDeCoimbra('2027-13-40', '10:00'), null);
});

// ---------- o Node ----------

test('R545: se o Homebrew apagou o Node deste processo, usa-se o que lá está agora', () => {
    assert.equal(caminhoDoNode({ atual: '/velho/node', existe: () => true }), '/velho/node');
    assert.equal(caminhoDoNode({ atual: '/velho/node', existe: c => c === '/opt/homebrew/bin/node', env: { PATH: '/usr/bin' } }), '/opt/homebrew/bin/node');
    assert.equal(caminhoDoNode({ atual: '/velho/node', existe: c => c === '/meu/node', env: { PATH: `/usr/bin${path.delimiter}/meu` } }), path.join('/meu', 'node'));
    assert.equal(caminhoDoNode({ atual: '/velho/node', existe: () => false, env: {} }), '/velho/node', 'sem nenhum, fica o erro de sempre');
});

test('R545: o arranque automático guarda o atalho do Homebrew, e só se for este mesmo Node', () => {
    const reais = /** @type {Record<string, string>} */ ({ '/cellar/node/26/bin/node': '/cellar/node/26/bin/node', '/a/node': '/cellar/node/26/bin/node', '/b/node': '/outro/node' });
    const real = (/** @type {string} */ c) => { if (!reais[c]) throw new Error('ENOENT'); return reais[c]; };
    assert.equal(caminhoEstavelDoNode({ atual: '/cellar/node/26/bin/node', real, atalhos: ['/nada/node', '/b/node', '/a/node'] }), '/a/node');
    assert.equal(caminhoEstavelDoNode({ atual: '/cellar/node/26/bin/node', real, atalhos: ['/b/node'] }), '/cellar/node/26/bin/node');
    assert.equal(caminhoEstavelDoNode({ atual: '/nada', real, atalhos: ['/a/node'] }), '/nada');
});

// ---------- até quando e de quanto em quanto ----------

test('R545: tenta-se até ao fim da janela; quem chega tarde tem 5 minutos; a abertura seguinte tem 3 de avanço', () => {
    const alvoMs = 1000 * MIN;
    const base = { alvoMs, janelaMs: 20 * MIN };
    assert.equal(fimDoCiclo({ ...base, agoraMs: alvoMs - 60 * MIN }), alvoMs + 20 * MIN);
    assert.equal(fimDoCiclo({ ...base, agoraMs: alvoMs + 5 * MIN }), alvoMs + 20 * MIN, 'ainda dentro da janela: o fim é o mesmo');
    assert.equal(fimDoCiclo({ ...base, agoraMs: alvoMs + 60 * MIN }), alvoMs + 65 * MIN);
    assert.equal(fimDoCiclo({ ...base, agoraMs: alvoMs - MIN, proximoAlvoMs: alvoMs + 15 * MIN }), alvoMs + 12 * MIN);
    assert.equal(fimDoCiclo({ ...base, agoraMs: alvoMs - MIN, proximoAlvoMs: alvoMs + 60 * MIN }), alvoMs + 20 * MIN);
    assert.equal(fimDoCiclo({ ...base, agoraMs: alvoMs - MIN, proximoAlvoMs: alvoMs + 2 * MIN }), alvoMs + MIN, 'duas aberturas coladas: a primeira tem sempre 1 minuto');
});

test('R545: longe de H as pausas crescem até 1 minuto e nunca passam por cima de H; à hora H são de 2 s', () => {
    const p = (/** @type {number} */ faltaMs, /** @type {number} */ seguidas) => pausaAntesDeRelancar({ faltaMs, seguidas });
    assert.deepEqual([1, 2, 3, 4, 5, 9].map(n => p(10 * MIN, n)), [5, 10, 20, 40, 60, 60].map(s => s * SEG));
    assert.equal(p(40 * SEG, 9), 11 * SEG, 'acorda a 29 s de H');
    assert.deepEqual([30, 0, -30].map(s => p(s * SEG, 9)), [2000, 2000, 2000]);
    assert.deepEqual([p(-2 * MIN, 1), p(-2 * MIN, 50)], [5000, 15_000]);
});

test('R545: as credenciais corrigidas no ficheiro valem a meio da espera; sem as duas, ficam as do arranque', async () => {
    await emPasta(pasta => {
        const f = path.join(pasta, 'x');
        assert.deepEqual(credenciaisDoDisco(f), {});
        fs.writeFileSync(f, 'INFORESTUDANTE_USER=u\n');
        assert.deepEqual(credenciaisDoDisco(f), {});
        fs.writeFileSync(f, 'INFORESTUDANTE_USER=u\nINFORESTUDANTE_PASS="p#1"\nOUTRA=x\n');
        assert.deepEqual(credenciaisDoDisco(f), { INFORESTUDANTE_USER: 'u', INFORESTUDANTE_PASS: 'p#1' });
    });
});

// ---------- o relógio ----------

test('R545: uma medida do relógio de antes de um acerto não conta, por mais certa que pareça', () => {
    const m = (/** @type {number} */ offsetMs, /** @type {number | undefined} */ incertezaMs) => ({ sincronizado: true, offsetMs, incertezaMs });
    assert.equal(melhorSincronizacao([m(8000, 5), m(20, 40), m(30, 60)])?.offsetMs, 20);
    assert.equal(melhorSincronizacao([m(10, 5), m(400, 60)])?.offsetMs, 10, 'uma diferença pequena é a deriva normal de dias de espera');
    assert.equal(melhorSincronizacao([m(10, 5), m(900, 400)])?.offsetMs, 10, 'dentro das incertezas das duas');
    assert.equal(melhorSincronizacao([m(10, 5), m(8000, 400)])?.offsetMs, 8000);
});

test('R545: um salto do relógio volta a medir e continua à espera do instante certo; sem quem meça, lança como antes', async () => {
    let parede = 0; let mono = 0; let offset = 0; let saltos = 0;
    const opcoes = { agora: () => parede, monotono: () => mono, dormir: async (/** @type {number} */ ms) => { mono += ms; parede += ms; if (mono === 60_000) parede += 3_600_000; } };
    await esperarAte(new Date(300_000), () => offset, { ...opcoes, aoSaltar: async () => { saltos++; offset = -3_600_000; } });
    assert.equal(saltos, 1);
    assert.equal(mono, 300_000, 'esperou os 5 minutos verdadeiros');
    parede = 0; mono = 0;
    await assert.rejects(esperarAte(new Date(300_000), 0, opcoes), /Salto do relógio/);
});

test('R545: quem espera pode acabar a espera a meio', async () => {
    let voltas = 0;
    await assert.rejects(esperarAte(new Date(Date.now() + MIN), 0, { dormir: async () => {}, aCadaVolta: () => { if (++voltas === 3) throw new Error('já chega'); } }), /já chega/);
    assert.equal(voltas, 3);
});

// ---------- o processo que inscreve ----------

test('R545: um inscrever preso é parado no prazo, à força se preciso, e o PID fica anotado só enquanto corre', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    await emPasta(async pasta => {
        /** @type {string[]} */ const sinais = [];
        /** @type {(number | undefined)[]} */ const pids = [];
        const filho = Object.assign(new EventEmitter(), { pid: 77, stdout: new PassThrough(), stderr: new PassThrough(), kill: (/** @type {string} */ s) => { sinais.push(s); } });
        const r = correrInscrever({ spawnFn: /** @type {any} */ (() => filho), ficheiroLog: path.join(pasta, 'x.log'), prazoMs: 5000, aoMudar: pid => pids.push(pid) });
        t.mock.timers.tick(4999);
        assert.deepEqual(sinais, []);
        t.mock.timers.tick(1);
        assert.deepEqual(sinais, ['SIGTERM']);
        t.mock.timers.tick(10_000);
        assert.deepEqual(sinais, ['SIGTERM', 'SIGKILL']);
        filho.emit('close', null, 'SIGKILL');
        const fim = await r;
        assert.match(fim.ok ? '' : fim.erro, /não acabou a tempo/);
        assert.deepEqual(pids, [77, undefined]);
    });
});

test('R545: atualizar troca, no arranque automático, a pasta da versão do Node pelo atalho; outro Node escolhido à mão fica', () => {
    const { nodeQueFica } = require('../scripts/atualizar');
    const plist = (/** @type {string} */ node) => `<array><string>/usr/bin/caffeinate</string><string>${node}</string><string>/s/src/agendar.js</string></array>`;
    assert.equal(nodeQueFica(plist('/opt/homebrew/Cellar/node/26.10.0/bin/node'), '/opt/homebrew/bin/node'), plist('/opt/homebrew/bin/node'));
    assert.equal(nodeQueFica(plist('/usr/local/Cellar/node@22/22.1.0/bin/node'), '/usr/local/bin/node'), plist('/usr/local/bin/node'));
    assert.equal(nodeQueFica(plist('/Users/x/.nvm/versions/node/v22/bin/node'), '/opt/homebrew/bin/node'), plist('/Users/x/.nvm/versions/node/v22/bin/node'));
    assert.equal(nodeQueFica(plist('/opt/homebrew/Cellar/node/26.10.0/bin/node'), '/a&b/node'), plist('/a&amp;b/node'));
});

test('R545: um registo que não se consegue escrever (o disco cheio) não derruba o agendador nem o inscrever', async () => {
    await emPasta(async pasta => {
        const naoSeEscreve = path.join(pasta, 'nao-existe', 'x.log');
        /** @type {string[]} */ const saidas = [];
        assert.doesNotThrow(() => criarLog({ ficheiro: naoSeEscreve, saida: l => saidas.push(l) })('olá'));
        assert.match(saidas[0], /olá$/);
        const filho = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough() });
        /** @type {string[]} */ const linhas = [];
        const r = correrInscrever({ spawnFn: /** @type {any} */ (() => filho), ficheiroLog: naoSeEscreve, terminal: { log: l => linhas.push(l), error: () => {} } });
        filho.stdout.end('a inscrever\n');
        await new Promise(res => filho.stdout.once('end', res));
        filho.emit('close', 0, null);
        assert.deepEqual(await r, { ok: true });
        assert.deepEqual(linhas, ['a inscrever']);
    });
});

test('R545: o código de saída chega a quem relança (3 é login recusado)', async () => {
    await emPasta(async pasta => {
        const filho = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough() });
        const r = correrInscrever({ spawnFn: /** @type {any} */ (() => filho), ficheiroLog: path.join(pasta, 'x.log') });
        filho.emit('close', 3, null);
        assert.deepEqual(await r, { ok: false, erro: 'processo terminou com código 3', codigo: 3 });
    });
});

// ---------- o login ----------

/** @param {{ entrada?: number, depois?: number }} estados o estado HTTP da página de login e o da resposta ao entrar */
function paginaDeLogin({ entrada = 200, depois = 200 } = {}) {
    let preenchidos = 0;
    /** @type {(r: any) => void} */ let aoResponder = () => {};
    const responder = (/** @type {number} */ estado) => aoResponder({ status: () => estado, request: () => ({ isNavigationRequest: () => true }) });
    const campo = { fill: async () => { preenchidos++; }, click: async () => { responder(depois); } };
    return { preenchidos: () => preenchidos, on: (/** @type {string} */ _e, /** @type {any} */ f) => { aoResponder = f; }, goto: async () => { responder(entrada); }, getByRole: () => campo,
        url: () => 'https://inforestudante.uc.pt/nonio/security/login.do', waitForURL: async () => { throw Object.assign(new Error('Timeout 30000ms'), { name: 'TimeoutError' }); } };
}

test('R545: o site em baixo (5xx) não é uma palavra-passe errada: não se escreve a palavra-passe numa página de erro nem se pára a insistência', async () => {
    const emBaixo = paginaDeLogin({ entrada: 503 });
    await assert.rejects(loginAutomatico(emBaixo, 'u', 'p'), err => { assert.match(/** @type {Error} */ (err).message, /HTTP 503/); assert.equal(loginFoiRecusado(err), false); return true; });
    assert.equal(emBaixo.preenchidos(), 0);
    await assert.rejects(loginAutomatico(paginaDeLogin({ depois: 502 }), 'u', 'p'), err => { assert.match(/** @type {Error} */ (err).message, /HTTP 502/); assert.equal(loginFoiRecusado(err), false); return true; });
    await assert.rejects(loginAutomatico(paginaDeLogin(), 'u', 'p'), err => { assert.match(/** @type {Error} */ (err).message, /não aceitou o login/); assert.equal(loginFoiRecusado(err), true); return true; });
});

// ---------- o que conta como falta ----------

test('R545: faltar uma opção de reserva diz-se; só a UC, a 1.ª opção ou todas as de um tipo de aula custam a inscrição', () => {
    const ucs = [{ nome: 'A', opcoes: ['T1', 'T2', 'T3'] }, { nome: 'B', perfis: { teorica: ['T1'], pratica: ['P1', 'P2'] } }];
    const r = (/** @type {string} */ uc, /** @type {string[]} */ ausentes, existe = true) => ({ uc, existe, turmas: ausentes.map(codigo => ({ codigo, existe: false })) });
    const graves = (/** @type {any[]} */ resultados) => faltasDoLogin(resultados, ucs).filter(f => f.grave).map(f => f.texto);
    assert.deepEqual(faltasDoLogin([r('A', ['T2']), r('B', ['P2'])], ucs), [{ texto: 'A: turma T2', grave: false }, { texto: 'B: turma P2', grave: false }]);
    assert.deepEqual(graves([r('A', ['T1']), r('B', ['P1', 'P2'])]), ['A: turma T1', 'B: turma P1', 'B: turma P2']);
    assert.deepEqual(graves([r('A', [], false)]), ['UC A']);

    const p = (/** @type {number} */ indice, /** @type {string | undefined} */ turma, motivo = 'x') => ({ indice, nome: ucs[indice].nome, turma, motivo });
    assert.deepEqual(problemasGraves([p(0, 'T2'), p(1, 'P2')], ucs), []);
    assert.equal(problemasGraves([p(0, 'T1')], ucs).length, 1);
    assert.equal(problemasGraves([p(1, 'P1'), p(1, 'P2')], ucs).length, 2);
    assert.equal(problemasGraves([p(0, undefined)], ucs).length, 1, 'a página inteira não se lê');
    assert.equal(problemasGraves([p(0, 'T1', 'turma-so-pela-coluna')], ucs).length, 0, 'o bot acha-a por outro caminho');
});

// ---------- a sessão ----------

test('R545: as verificações do próprio agendador passam (token e PID do bloqueio); qualquer outro processo continua recusado', async () => {
    await emPasta(async pasta => {
        const agendador = path.join(pasta, 'agendador.lock');
        const sessao = path.join(pasta, 'sessao.lock');
        const agora = new Date().toISOString();
        fs.writeFileSync(agendador, JSON.stringify({ pid: process.pid, iniciadoEm: agora, token: 'a' }));
        fs.writeFileSync(sessao, JSON.stringify({ pid: process.pid, iniciadoEm: agora, token: 's' }));
        const pedir = () => recusarSeAgendadorAtivo('preflight', agendador);
        await comAmbiente({ SESSAO_LOCK_PATH: undefined, SESSAO_TOKEN: 's' }, () => assert.doesNotThrow(pedir));
        for (const token of [undefined, '', 'a', 'outro']) await comAmbiente({ SESSAO_LOCK_PATH: undefined, SESSAO_TOKEN: token }, () => assert.throws(pedir, /segunda sessão/));
        fs.writeFileSync(sessao, JSON.stringify({ pid: process.ppid, iniciadoEm: agora, token: 's' }));
        await comAmbiente({ SESSAO_LOCK_PATH: undefined, SESSAO_TOKEN: 's' }, () => assert.throws(pedir, /segunda sessão/, 'a sessão tem de ser a do agendador'));
        fs.rmSync(sessao);
        await comAmbiente({ SESSAO_LOCK_PATH: undefined, SESSAO_TOKEN: 'undefined' }, () => assert.throws(pedir, /segunda sessão/));
    });
});

test('R545: se o agendador morrer de repente e o inscrever ficar vivo, ninguém abre uma segunda sessão até ele fechar', async () => {
    await emPasta(async pasta => {
        const sessao = path.join(pasta, 'sessao.lock');
        await comAmbiente({ SESSAO_TOKEN: undefined }, () => {
            const libertar = tomarSessao('agendar', sessao);
            anotarFilhoDaSessao('de-outro', process.pid, sessao);
            assert.equal(JSON.parse(fs.readFileSync(sessao, 'utf8')).filho, undefined, 'só o dono anota');
            anotarFilhoDaSessao(libertar.token, process.pid, sessao);
            const dono = JSON.parse(fs.readFileSync(sessao, 'utf8'));
            assert.equal(dono.filho.pid, process.pid);
            assert.equal(dono.token, libertar.token);
            assert.equal(filhoOrfaoDaSessao(sessao), null, 'com o dono vivo não há órfão');

            fs.writeFileSync(sessao, JSON.stringify({ ...dono, pid: -1 }));
            assert.equal(filhoOrfaoDaSessao(sessao), process.pid);
            assert.throws(() => tomarSessao('agendar', sessao), /ainda está ligado à conta/);

            fs.writeFileSync(sessao, JSON.stringify({ ...dono, pid: -1, filho: { pid: -1 } }));
            tomarSessao('agendar', sessao)();
            assert.equal(fs.existsSync(sessao), false, 'com os dois mortos, a sessão recupera-se');
        });
    });
});

test('R545: anotar o processo e tirá-lo não estraga o bloqueio, e nunca lança', async () => {
    await emPasta(async pasta => {
        const sessao = path.join(pasta, 'sessao.lock');
        anotarFilhoDaSessao('x', 1, sessao);
        assert.equal(fs.existsSync(sessao), false);
        await comAmbiente({ SESSAO_TOKEN: undefined }, () => {
            const libertar = tomarSessao('agendar', sessao);
            const antes = fs.readFileSync(sessao, 'utf8');
            anotarFilhoDaSessao(libertar.token, process.pid, sessao);
            anotarFilhoDaSessao(libertar.token, undefined, sessao);
            assert.deepEqual(JSON.parse(fs.readFileSync(sessao, 'utf8')), JSON.parse(antes));
            assert.equal(fs.statSync(sessao).mode & 0o777, 0o600);
            libertar();
            assert.equal(fs.existsSync(sessao), false);
        });
    });
});

// ---------- o agendador que não arranca ----------

test('R545: um agendador que não consegue arrancar avisa, uma vez por hora pela mesma razão, e não avisa por um config antigo', async () => {
    await emPasta(async pasta => {
        const { horaDeCoimbra } = require('./ajudas/hora');
        const escrever = (/** @type {number} */ emMs) => fs.writeFileSync(path.join(pasta, 'config.json'), JSON.stringify({ timeoutEsperaMinutos: 1, warmupMinutos: 1, keepAliveSegundos: 30, conflitosReserva: 'avisar',
            unidadesCurriculares: [{ nome: 'UC', opcoes: ['T1'] }], notificacao: { ativa: false, ntfyTopic: 'x', timeoutMs: 1000 }, ...horaDeCoimbra(emMs) }));
        /** @type {string[]} */ const enviados = [];
        const avisar = /** @type {any} */ (async (/** @type {any} */ _c, /** @type {string} */ titulo, /** @type {string} */ corpo) => { enviados.push(`${titulo} | ${corpo}`); return true; });
        const cwd = process.cwd();
        process.chdir(pasta);
        try {
            await comAmbiente({ CONFIG_PATH: undefined, AGENDADOR_LOCK_PATH: undefined, AGENDADOR_ESTADO_PATH: undefined, SESSAO_LOCK_PATH: undefined }, async () => {
                escrever(60 * MIN);
                assert.equal(await avisarParagem(new Error('a conta está em uso'), { avisar }), true);
                assert.equal(await avisarParagem(new Error('a conta está em uso'), { avisar }), false, 'o launchd insiste de 10 em 10 segundos');
                assert.equal(await avisarParagem(new Error('outra razão'), { avisar }), true);
                assert.equal(await avisarParagem(new Error('outra razão'), { avisar, agora: () => Date.now() + 61 * MIN }), true);
                assert.equal(enviados.length, 3);
                assert.match(enviados[0], /não está a correr \| a conta está em uso/);
                escrever(-25 * 60 * MIN);
                assert.equal(await avisarParagem(new Error('mais uma'), { avisar }), false, 'a abertura foi há mais de um dia');
                escrever(60 * MIN);
                fs.writeFileSync('agendador.lock', JSON.stringify({ pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'x' }));
                assert.equal(await avisarParagem(new Error('mais uma'), { avisar }), false, 'há outro agendador a correr');
                fs.rmSync('agendador.lock');
                fs.writeFileSync('config.json', 'estragado');
                assert.equal(await avisarParagem(new Error('mais uma'), { avisar }), false, 'nunca lança');
            });
        } finally { process.chdir(cwd); }
    });
});
