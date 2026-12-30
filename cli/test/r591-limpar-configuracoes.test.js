import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { createElement as h } from 'react';

// R591 (D526): limpar as configurações, com ou sem as credenciais. O que se protege: só sai o que está na lista; mantidas as credenciais, elas ficam iguais e o resto do .env volta ao início, em
// simulação; perto da hora H, com o sniper a trabalhar ou com um agendador fora da automação, nada se toca; e nada disto se faz sem o «sim» escrito.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { limparConfiguracoes, bloqueioDaLimpeza, ErroDaLimpeza } = await import('../src/limpar-configuracoes.js');
const { EcraLimpar, FluxoLimpar, estadoInicial, reduzirLimpeza } = await import('../src/ecra-limpar.js');
const { App, acaoDaTecla } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { trilhoDoEcra } = await import('../src/trilho.js');
afterEach(cleanup);

const AGORA = new Date('2027-01-10T12:00:00Z'), SEGREDO = 'Inventada #1 "x"', UTILIZADOR = 'inventado@exemplo.pt';
const MODELO = '# O modelo\nDRY_RUN=true\nINFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=\nINFORESTUDANTE_EMAIL_API_KEY=\n';
const DAS_CONFIGURACOES = ['config.json', 'config.proposto.json', 'configs', 'estado.json', 'agendador.estado.json', 'ao-vivo.json', 'prontidao.estado.json', 'boas-vindas.vistas', 'retratos', 'config.json.corrompido-1'];
const QUE_FICAM = ['.env.example', 'agendador.log', 'calendarios', 'capturas', 'debug', 'outputs', 'version.mjs'];
const CONFIG = { diaExecucao: '2027-02-15', horaExecucao: '11:00:00', unidadesCurriculares: [{ nome: 'UC A', opcoes: ['TP1'] }] };

/** Uma instalação inventada, numa pasta temporária, com uma pasta de utilizador também inventada. */
function comInstalacao(fn) {
    const base = mkdtempSync(join(tmpdir(), 'sniper-r591-')), raiz = join(base, 'sniper'), casa = join(base, 'casa');
    mkdirSync(join(casa, 'Library', 'LaunchAgents'), { recursive: true }); mkdirSync(raiz);
    const escrever = (nome, texto) => writeFileSync(join(raiz, nome), texto);
    for (const p of ['configs', 'retratos', 'calendarios', 'capturas', 'debug', 'outputs']) { mkdirSync(join(raiz, p)); escrever(`${p}/ficheiro.json`, '{}'); }
    escrever('config.json', JSON.stringify(CONFIG)); escrever('.env.example', MODELO); escrever('auth.json', '{}'); escrever('.env.copia', 'X=1\n');
    for (const n of ['config.proposto.json', 'agendador.estado.json', 'ao-vivo.json', 'prontidao.estado.json', 'boas-vindas.vistas', 'agendador.log', 'version.mjs', 'config.json.corrompido-1']) escrever(n, '{}');
    escrever('estado.json', JSON.stringify({ versao: 1, ucs: { 'UC A': { uc: 'UC A', fase: 'confirmada' } } }));
    escrever('.env', `# meu\nDRY_RUN=false\nINFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS='${SEGREDO}'\nINFORESTUDANTE_EMAIL_API_KEY=chave\nOUTRA=1\n`);
    const chamadas = [], sistema = { raiz, casa, plataforma: 'darwin', uid: 501, agora: () => AGORA, esperaMs: 0, removerAutomacao: async () => { chamadas.push('automacao'); return { ok: true }; }, desativarVerificacao: () => { chamadas.push('verificacao'); return { ok: true }; } };
    const plist = (etiqueta, pasta) => writeFileSync(join(casa, 'Library', 'LaunchAgents', `${etiqueta}.plist`), `<plist><string>${pasta}/src/x.js</string></plist>`);
    return Promise.resolve(fn({ raiz, casa, sistema, escrever, chamadas, plist, ha: n => existsSync(join(raiz, n)), ler: n => readFileSync(join(raiz, n), 'utf8') })).finally(() => rmSync(base, { recursive: true, force: true }));
}
const codigo = async p => { try { await p(); } catch (err) { assert.ok(err instanceof ErroDaLimpeza, String(err)); assert.ok(!String(err.message).includes(SEGREDO)); return err.codigo; } return 'limpou'; };

test('591: sem as credenciais na limpeza, elas ficam iguais e o resto do .env volta ao modelo, em simulação', () => comInstalacao(async ({ sistema, ha, ler, raiz }) => {
    const r = await limparConfiguracoes({ comCredenciais: false }, sistema);
    for (const n of DAS_CONFIGURACOES) assert.ok(!ha(n), n);
    for (const n of [...QUE_FICAM, '.env', 'auth.json', '.env.copia']) assert.ok(ha(n), n);
    assert.deepEqual({ ...parseEnv(ler('.env')) }, { DRY_RUN: 'true', INFORESTUDANTE_USER: UTILIZADOR, INFORESTUDANTE_PASS: SEGREDO, INFORESTUDANTE_EMAIL_API_KEY: '' });
    if (process.platform !== 'win32') assert.equal(statSync(join(raiz, '.env')).mode & 0o777, 0o600);
    assert.deepEqual(r, { porApagar: [], porConfirmar: false, despertares: true });
    assert.ok(readdirSync(raiz).every(n => !n.includes('.tmp')));
}));

test('591: com as credenciais, também saem o .env, as cópias dele e a sessão guardada; o .env.example fica', () => comInstalacao(async ({ sistema, ha, ler }) => {
    await limparConfiguracoes({ comCredenciais: true }, sistema);
    for (const n of [...DAS_CONFIGURACOES, '.env', 'auth.json', '.env.copia']) assert.ok(!ha(n), n);
    for (const n of QUE_FICAM) assert.ok(ha(n), n);
    assert.equal(ler('.env.example'), MODELO);
}));

test('591: as credenciais incluem-se só com `true`; sem .env, ou com um incompleto, não se inventa nada', () => comInstalacao(async ({ sistema, ha, ler, escrever, raiz }) => {
    await limparConfiguracoes({ comCredenciais: /** @type {any} */ ('sim') }, sistema);
    assert.ok(ha('.env') && ha('auth.json'));
    escrever('.env', `DRY_RUN=false\nINFORESTUDANTE_USER=${UTILIZADOR}\n`);
    await limparConfiguracoes({ comCredenciais: false }, sistema);
    const so = parseEnv(ler('.env')); assert.equal(so.INFORESTUDANTE_USER, UTILIZADOR); assert.equal(so.INFORESTUDANTE_PASS, ''); assert.equal(so.DRY_RUN, 'true');
    rmSync(join(raiz, '.env'));
    await limparConfiguracoes({ comCredenciais: false }, sistema);
    assert.ok(!ha('.env'));
}));

test('591: uma ligação simbólica sai ela, nunca o que está do outro lado', () => comInstalacao(async ({ sistema, raiz, casa }) => {
    mkdirSync(join(casa, 'meus')); writeFileSync(join(casa, 'meus', 'perfil.json'), '{}'); rmSync(join(raiz, 'configs'), { recursive: true });
    symlinkSync(join(casa, 'meus'), join(raiz, 'configs'));
    rmSync(join(raiz, 'retratos'), { recursive: true }); symlinkSync(join(casa, 'ja-nao-existe'), join(raiz, 'retratos'));
    await limparConfiguracoes({ comCredenciais: true }, sistema);
    assert.ok(readdirSync(raiz).every(n => n !== 'configs' && n !== 'retratos'), 'também a que já não leva a lado nenhum'); assert.ok(existsSync(join(casa, 'meus', 'perfil.json')));
}));

test('591: a inscrição por confirmar não se esquece: o registo dela fica', () => comInstalacao(async ({ sistema, escrever, ha, ler }) => {
    for (const texto of [JSON.stringify({ versao: 1, ucs: { 'UC A': { uc: 'UC A', fase: 'gravada' } } }), JSON.stringify({ versao: 1, ucs: { 'UC A': { uc: 'UC A', fase: 'incerta' } } }), '{ilegível']) {
        escrever('estado.json', texto);
        const r = await limparConfiguracoes({ comCredenciais: false }, sistema);
        assert.equal(r.porConfirmar, true); assert.equal(ler('estado.json'), texto);
    }
    const perfil = 'configs/meu.estado.json';
    await import('node:fs').then(fs => fs.mkdirSync(join(sistema.raiz, 'configs')));
    escrever(perfil, JSON.stringify({ versao: 1, ucs: { X: { uc: 'X', fase: 'incerta' } } })); escrever('configs/meu.json', '{}');
    await limparConfiguracoes({ comCredenciais: true }, sistema);
    assert.ok(ha(perfil)); assert.ok(!ha('configs/meu.json'));
}));

test('591: perto da hora H nada se toca; nos perfis também conta', () => comInstalacao(async ({ sistema, escrever, ha, ler, chamadas, raiz }) => {
    const antes = ler('.env');
    for (const [agora, perto] of [['2027-02-15T07:59:00Z', false], ['2027-02-15T08:01:00Z', true], ['2027-02-15T11:00:00Z', true], ['2027-02-15T12:59:00Z', true], ['2027-02-15T13:01:00Z', false]]) assert.equal(bloqueioDaLimpeza({ ...sistema, agora: () => new Date(agora) })?.codigo === 'hora-h', perto, agora);
    escrever('configs/ficheiro.json', JSON.stringify(CONFIG)); rmSync(join(raiz, 'config.json'));
    assert.equal(await codigo(() => limparConfiguracoes({ comCredenciais: true }, { ...sistema, agora: () => new Date('2027-02-15T10:00:00Z') })), 'hora-h');
    assert.equal(ler('.env'), antes); assert.ok(ha('estado.json') && ha('auth.json')); assert.deepEqual(chamadas, []);
}));

test('591: com a conta em uso, ou um agendador fora da automação, nada se toca', () => comInstalacao(async ({ sistema, escrever, ha, plist, chamadas, raiz }) => {
    const vivo = JSON.stringify({ pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'x' });
    escrever('sessao.lock', vivo);
    assert.equal(await codigo(() => limparConfiguracoes({ comCredenciais: true }, sistema)), 'conta-em-uso');
    rmSync(join(raiz, 'sessao.lock')); escrever('agendador.lock', vivo);
    assert.equal(await codigo(() => limparConfiguracoes({ comCredenciais: true }, sistema)), 'agendador');
    plist('pt.sniper.agendar', raiz);
    await assert.rejects(limparConfiguracoes({ comCredenciais: true }, sistema), { codigo: 'agendador', desligada: true }, 'a automação saiu mas o agendador não parou');
    assert.ok(ha('.env') && ha('config.json') && ha('auth.json'));
    chamadas.length = 0;
    assert.equal(await codigo(() => limparConfiguracoes({ comCredenciais: true }, { ...sistema, removerAutomacao: async () => { chamadas.push('automacao'); rmSync(join(raiz, 'agendador.lock')); return { ok: true }; } })), 'limpou');
    assert.deepEqual(chamadas, ['automacao']); assert.ok(!ha('config.json'));
}));

test('591: a automação e a verificação diária desligam-se antes, e só se forem desta instalação', async () => {
    await comInstalacao(async ({ sistema, plist, chamadas, casa, raiz, ha }) => {
        plist('pt.sniper.agendar', `${raiz}-outra`); plist('pt.sniper.verificar', join(casa, 'outro'));
        await limparConfiguracoes({ comCredenciais: false }, sistema);
        assert.deepEqual(chamadas, []); assert.ok(!ha('config.json'));
    });
    await comInstalacao(async ({ sistema, plist, raiz, ha }) => {
        plist('pt.sniper.agendar', raiz); plist('pt.sniper.verificar', raiz);
        const vistos = [];
        await limparConfiguracoes({ comCredenciais: false }, { ...sistema, removerAutomacao: async () => { vistos.push(ha('config.json')); return { ok: true }; }, desativarVerificacao: () => { vistos.push(ha('config.json')); return { ok: true }; } });
        assert.deepEqual(vistos, [true, true], 'com a configuração ainda lá: é dela que se sabe que despertares cancelar');
    });
    for (const [falha, esperado] of [[{ ok: false, passo: 'despertar' }, 'limpou'], [{ ok: false, passo: 'plataforma' }, 'automacao']]) await comInstalacao(async ({ sistema, plist, raiz }) => {
        plist('pt.sniper.agendar', raiz);
        let r = null;
        assert.equal(await codigo(async () => { r = await limparConfiguracoes({ comCredenciais: false }, { ...sistema, removerAutomacao: async () => falha }); }), esperado);
        if (r) assert.equal(/** @type {any} */ (r).despertares, false);
    });
});

test('591: o que não se consegue apagar diz-se, e o resto sai', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, () => comInstalacao(async ({ sistema, raiz, ha }) => {
    chmodSync(join(raiz, 'retratos'), 0o500);
    try {
        const r = await limparConfiguracoes({ comCredenciais: true }, sistema);
        assert.deepEqual(r.porApagar, ['retratos']); assert.ok(!ha('.env') && !ha('config.json') && !ha('boas-vindas.vistas'));
    } finally { chmodSync(join(raiz, 'retratos'), 0o700); }
}));

const T = (tecla, chave = {}) => ({ tecla, chave }), ENTER = T('', { return: true }), BAIXO = T('', { downArrow: true });
const correr = (...ts) => ts.reduce(reduzirLimpeza, estadoInicial());
test('591: só o «sim» escrito limpa, e a opção que se confirma é a que se escolheu', () => {
    assert.equal(correr().indice, 0, 'começa na que mantém as credenciais');
    assert.equal(correr(ENTER, ENTER).limpar, null);
    assert.equal(correr(ENTER, ENTER).recusado, true);
    for (const t of ['s', 'si', 'nao', 'limpar']) assert.equal(correr(ENTER, ...[...t].map(c => T(c)), ENTER).limpar, null, t);
    assert.deepEqual(correr(ENTER, T('s'), T('i'), T('m'), ENTER).limpar, { comCredenciais: false });
    assert.deepEqual(correr(BAIXO, ENTER, T('S'), T('I'), T('M'), ENTER).limpar, { comCredenciais: true });
});

const semCores = q => String(q ?? '').replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, ''), esperar = (ms = 40) => new Promise(r => setTimeout(r, ms));
const ate = async (f, frase) => { for (let i = 0; i < 100; i++) { if (f()) return; await esperar(20); } assert.fail(frase); };
test('591: o ecrã diz o que sai e o que fica, em todas as janelas', () => {
    for (const [colunas, linhas] of [[80, 24], [110, 36], [207, 58]]) for (const estado of [estadoInicial(), correr(BAIXO), correr(ENTER), correr(BAIXO, ENTER)]) {
        const q = semCores(render(h(EcraLimpar, { modo: 'simulacao', hora: '12:00', colunas, linhas, estado })).lastFrame()), ls = q.split('\n');
        assert.ok(ls.length <= linhas && ls.every(l => [...l].length <= colunas), `${colunas}×${linhas}`);
        assert.match(q, /[Cc]redenciais/); assert.match(q, /Esc/);
        if (estado.fase === 'pedir') { assert.match(q, /Escreve sim/); assert.match(q.replace(/\s+/g, ' '), /não se pode desfazer/); }
        cleanup();
    }
});

test('591: o resultado diz o que ficou por fazer, e só isso', () => {
    const fim = (resultado, indice = 0) => { const q = semCores(render(h(EcraLimpar, { modo: 'simulacao', hora: '12:00', colunas: 110, linhas: 36, estado: { ...estadoInicial(), indice, fase: 'feito' }, resultado })).lastFrame()).replace(/[\s│]+/g, ' '); cleanup(); return q; };
    const bem = fim({ porApagar: [], porConfirmar: false, despertares: true });
    assert.match(bem, /credenciais foram mantidas e o modo voltou a simulação/); assert.doesNotMatch(bem, /por confirmar|despertares|Não foi possível/);
    assert.match(fim({ porApagar: [], porConfirmar: false, despertares: true }, 1), /credenciais também foram apagadas/);
    const mal = fim({ porApagar: ['retratos', 'configs'], porConfirmar: true, despertares: false });
    assert.match(mal, /registo de uma inscrição por confirmar/); assert.match(mal, /despertares agendados do Mac não foram cancelados/); assert.match(mal, /Não foi possível apagar: retratos, configs\./);
    const pequeno = semCores(render(h(EcraLimpar, { modo: 'simulacao', hora: '12:00', colunas: 40, linhas: 10, estado: estadoInicial() })).lastFrame());
    assert.ok(pequeno.split('\n').every(l => [...l].length <= 40));
});

test('591: o fluxo limpa uma só vez, mostra o resultado e reabre o sniper; um impedimento diz-se', async () => {
    const pedidos = []; let reabriu = 0, acabar = () => {};
    const a = render(h(FluxoLimpar, { modo: 'simulacao', hora: '12:00', colunas: 110, linhas: 36, bloqueio: null, limpar: p => { pedidos.push(p); return new Promise(r => { acabar = () => r({ porApagar: [], porConfirmar: false, despertares: true }); }); }, reabrir: () => { reabriu++; }, aoTerminar: () => assert.fail('não volta atrás') }));
    for (const t of ['\r', 's', 'i', 'm', '\r', '\r', '\u001B']) { a.stdin.write(t); await esperar(); }
    assert.deepEqual(pedidos, [{ comCredenciais: false }]);
    acabar(); await ate(() => /Configurações limpas/.test(semCores(a.lastFrame())), 'não acabou');
    a.stdin.write('\r'); await ate(() => reabriu === 1, 'não reabriu');
    let voltou = 0;
    const b = render(h(FluxoLimpar, { modo: 'simulacao', hora: '12:00', colunas: 110, linhas: 36, bloqueio: { codigo: 'hora-h' }, limpar: () => assert.fail('bloqueado'), reabrir: () => {}, aoTerminar: () => { voltou++; } }));
    for (const t of ['\r', 's', 'i', 'm', '\r']) { b.stdin.write(t); await esperar(); }
    assert.match(semCores(b.lastFrame()), /perto da hora H/);
    b.stdin.write('\u001B'); await ate(() => voltou === 1, 'não voltou');
    const c = render(h(FluxoLimpar, { modo: 'simulacao', hora: '12:00', colunas: 110, linhas: 36, bloqueio: null, limpar: async () => { throw new ErroDaLimpeza('agendador', true); }, reabrir: () => assert.fail('não limpou'), aoTerminar: () => {} }));
    for (const t of ['\r', 's', 'i', 'm', '\r']) { c.stdin.write(t); await esperar(); }
    await ate(() => /nada foi apagado/i.test(semCores(c.lastFrame())), 'não disse');
    assert.match(semCores(c.lastFrame()), /arranque automático já tinha/);
});

test('591: abre-se nas Configurações e pela paleta, e perto da hora H fica fechado', async () => {
    const REAL = { ...ESTADOS_DEMO.find(e => e.id === 'espera'), botACorrer: true };
    const montar = (real = REAL, mais = {}) => render(h(App, { ler: () => real, intervaloMs: 60, escreverCredenciais: () => ({}), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), limpeza: { bloqueio: () => null, limpar: async () => ({ porApagar: [], porConfirmar: false, despertares: true }), reabrir: () => {} }, ...mais }));
    const a = montar(); await esperar(80);
    for (const t of ['c', '8', '\r']) { a.stdin.write(t); await esperar(60); }
    await ate(() => /Manter as credenciais/.test(semCores(a.lastFrame())), 'pelas Configurações');
    a.stdin.write('\u001B'); await ate(() => /Arranque automático|Automação/.test(semCores(a.lastFrame())), 'o Esc volta às Configurações');
    const b = montar(); await esperar(80);
    for (const t of ['/', 'limpar-conf']) { b.stdin.write(t); await esperar(80); }
    await ate(() => /Nada é apagado sem confirmação/.test(semCores(b.lastFrame())), 'a paleta diz o que o comando faz');
    assert.match(semCores(b.lastFrame()), /pede o «sim» escrito/); assert.doesNotMatch(semCores(b.lastFrame()), /não grava|demonstração/);
    b.stdin.write('\r');
    await ate(() => /Manter as credenciais/.test(semCores(b.lastFrame())), 'pela paleta');
    const c = montar({ ...REAL, janela: true }); await esperar(80);
    for (const t of ['c', '8', '\r']) { c.stdin.write(t); await esperar(60); }
    assert.doesNotMatch(semCores(c.lastFrame()), /Manter as credenciais/);
    const e = montar({ ...REAL, janela: true }); await esperar(80);
    for (const t of ['/', 'limpar-conf', '\r']) { e.stdin.write(t); await esperar(80); }
    await ate(() => /está indisponível perto/.test(semCores(e.lastFrame())), 'pela paleta, perto da hora H');
    const d = montar(REAL, { limpeza: undefined }); await esperar(80);
    for (const t of ['c', '8', '\r']) { d.stdin.write(t); await esperar(60); }
    assert.doesNotMatch(semCores(d.lastFrame()), /Manter as credenciais/);
    for (const tecla of ['q', '?', '/', 'i']) assert.equal(acaoDaTecla({ tecla, chave: {}, ecra: 'limpeza', comAutopiloto: true }), null, tecla);
    assert.deepEqual(trilhoDoEcra({ ecra: 'limpeza', anterior: 'configuracoes' }), ['Estado', 'Configurações', 'Limpar configurações']);
});
