import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { opcaoEscolhida } from './ajudas/paineis.js';
const semCores = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, '');
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, writeFileSync, statSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R549 (D478): a linha Vagas das Configurações. O que se protege: inscrever sozinho só fica gravado com o «sim» escrito; gravar a opção não toca em mais
// nada do config.json nem mostra o que lá está; sem configuração, ou perto da hora H, a linha não abre.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { lerDepoisDaHoraH, gravarDepoisDaHoraH, ErroDaOpcao } = await import('../src/depois-da-hora-h.js');
const { EcraDepoisDaHoraH, FluxoDepoisDaHoraH, estadoInicial, reduzirDepois, resumoDaOpcao, textoDoErro, OPCOES_DEPOIS } = await import('../src/ecra-depois-da-hora-h.js');
const { App, acaoDaTecla } = await import('../src/app.js');
const { executar } = await import('../src/entrada.js');
const { trilhoDoEcra } = await import('../src/trilho.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
afterEach(cleanup);

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const lido = q => semMoldura(String(q).replace(/\u001B\[[0-9;]*m/gu, '')).replace(/\s+/gu, ' ');
const T = (tecla, chave = {}) => ({ tecla, chave });
const ENTER = T('', { return: true });
const BAIXO = T('', { downArrow: true });
const TAM = { modo: 'simulacao', hora: '12:00', colunas: 110, linhas: 36 };
const CONFIG = { diaExecucao: '2027-02-15', horaExecucao: '11:00:00', notificacao: { ativa: true, ntfyTopic: 'topico-privado' }, unidadesCurriculares: [{ nome: 'UC A', opcoes: ['TP1'] }] };

function comPasta(fn) {
    const pasta = mkdtempSync(join(tmpdir(), 'sniper-r549-'));
    try { return fn(join(pasta, 'config.json'), pasta); } finally { rmSync(pasta, { recursive: true, force: true }); }
}

test('549: lê só a opção; sem ela é «avisar», e o que não se entende é `null`', () => comPasta(f => {
    assert.equal(lerDepoisDaHoraH(f), null, 'sem ficheiro');
    for (const [texto, esperado] of [[JSON.stringify(CONFIG), 'avisar'], [JSON.stringify({ ...CONFIG, depoisDaHoraH: 'nada' }), 'nada'], [JSON.stringify({ depoisDaHoraH: 'sim' }), null], ['{', null], ['[]', null], ['null', null]]) {
        writeFileSync(f, texto);
        assert.equal(lerDepoisDaHoraH(f), esperado, texto);
    }
}));

test('549: gravar muda só a opção, deixa o ficheiro privado e não deixa temporários', () => comPasta((f, pasta) => {
    writeFileSync(f, JSON.stringify(CONFIG), { mode: 0o644 });
    for (const valor of ['inscrever', 'nada', 'avisar']) {
        assert.equal(gravarDepoisDaHoraH(valor, { caminho: f }), valor);
        assert.deepEqual(JSON.parse(readFileSync(f, 'utf8')), { ...CONFIG, depoisDaHoraH: valor });
    }
    if (process.platform !== 'win32') assert.equal(statSync(f).mode & 0o777, 0o600);
    assert.deepEqual(readdirSync(pasta), ['config.json']);
}));

test('549: quando não consegue gravar, o ficheiro fica como estava e o erro não diz o que lá está', () => comPasta((f, pasta) => {
    const codigo = fn => { try { fn(); } catch (err) { assert.ok(err instanceof ErroDaOpcao); assert.doesNotMatch(err.message, /topico|config\.json/u); return err.codigo; } return 'gravou'; };
    assert.equal(codigo(() => gravarDepoisDaHoraH('avisar', { caminho: f })), 'sem-config');
    writeFileSync(f, '{');
    assert.equal(codigo(() => gravarDepoisDaHoraH('avisar', { caminho: f })), 'config-ilegivel');
    assert.equal(readFileSync(f, 'utf8'), '{');
    const antes = JSON.stringify(CONFIG);
    writeFileSync(f, antes);
    assert.equal(codigo(() => gravarDepoisDaHoraH(/** @type {any} */ ('sempre'), { caminho: f })), 'valor-invalido');
    const falha = code => ({ renameSync: () => { throw Object.assign(new Error('x'), { code }); } });
    assert.equal(codigo(() => gravarDepoisDaHoraH('nada', { caminho: f, sistema: falha('ENOSPC') })), 'sem-espaco');
    assert.equal(codigo(() => gravarDepoisDaHoraH('nada', { caminho: f, sistema: falha('EXDEV') })), 'erro-de-escrita');
    assert.equal(codigo(() => gravarDepoisDaHoraH('nada', { caminho: f, sistema: { renameSync: () => {} } })), 'nao-confirmado', 'relê o que ficou no disco');
    assert.equal(readFileSync(f, 'utf8'), antes);
    assert.ok(readdirSync(pasta).filter(n => n !== 'config.json').length <= 1, 'só o temporário do rename a fingir');
}));

test('549: «só avisar» e «não procurar» gravam com o Enter; «inscrever-me» só com o «sim» escrito', () => {
    const inicio = estadoInicial('avisar');
    assert.equal(reduzirDepois(inicio, ENTER).gravar, 'avisar');
    assert.equal([BAIXO, BAIXO, BAIXO, ENTER].reduce(reduzirDepois, inicio).gravar, 'nada');
    assert.equal(estadoInicial('nada').indice, 2, 'abre na que está escolhida');
    assert.equal(estadoInicial(null).indice, 0);
    assert.equal(reduzirDepois(inicio, T('', { upArrow: true })).indice, 0);
    assert.equal(reduzirDepois(inicio, T('x')), inicio);
    const pedido = [BAIXO, ENTER].reduce(reduzirDepois, inicio);
    assert.deepEqual([pedido.fase, pedido.gravar], ['pedir', null]);
    for (const texto of ['', 's', 'nao', 'sims']) {
        const r = [...texto].map(c => T(c)).concat(ENTER).reduce(reduzirDepois, pedido);
        assert.deepEqual([r.gravar, r.recusado, r.campo.t], [null, true, ''], `«${texto}»`);
    }
    assert.equal([...'Sim'].map(c => T(c)).concat(ENTER).reduce(reduzirDepois, pedido).gravar, 'inscrever');
    assert.equal(reduzirDepois(pedido, T('', { tab: true })), pedido);
});

test('549: o ecrã marca a opção de agora, diz o modo a sério e explica os erros', () => {
    const ver = props => lido(render(h(EcraDepoisDaHoraH, { ...TAM, atual: 'nada', estado: estadoInicial('nada'), ...props })).lastFrame());
    assert.match(ver({}), /✓ Não procurar/u);
    assert.doesNotMatch(ver({}), /✓ Só avisar/u);
    const pedir = [BAIXO, ENTER].reduce(reduzirDepois, estadoInicial('avisar'));
    assert.match(ver({ estado: pedir }), /Em simulação não procura nem grava nada/u);
    assert.match(ver({ estado: pedir, modo: 'gravacao' }), /GRAVAÇÃO REAL: .*sem voltar a perguntar/u);
    assert.match(ver({ estado: reduzirDepois(pedir, ENTER) }), /faltou o «sim»/iu);
    assert.match(ver({ erro: 'sem-espaco' }), /Não há espaço no disco/u);
    assert.match(textoDoErro('outro'), /Confirma o que está escolhido/u);
    assert.doesNotMatch(ver({ colunas: 30, linhas: 5 }), /Só avisar/u);
    for (const o of OPCOES_DEPOIS) assert.equal(resumoDaOpcao(o.valor), o.resumo);
    assert.equal(resumoDaOpcao('x'), null);
});

test('549: o fluxo volta depois de gravar; se a gravação falha, fica e diz porquê; o Esc não grava', async () => {
    const gravados = []; let voltas = 0; let falha = true;
    const { stdin, lastFrame } = render(h(FluxoDepoisDaHoraH, { ...TAM, atual: 'avisar', aoTerminar: () => { voltas++; }, gravar: v => { if (falha) { falha = false; throw new ErroDaOpcao('sem-permissao'); } gravados.push(v); } }));
    await esperar();
    stdin.write('\r'); await esperar();
    assert.match(lido(lastFrame()), /Sem permissão/u);
    assert.deepEqual([gravados, voltas], [[], 0]);
    stdin.write('\r'); await esperar();
    assert.deepEqual([gravados, voltas], [['avisar'], 1]);
    stdin.write('\u001B'); await esperar(120);
    assert.deepEqual([gravados.length, voltas], [1, 2]);
    cleanup();
    const outro = render(h(FluxoDepoisDaHoraH, { ...TAM, atual: 'avisar', aoTerminar: () => {}, gravar: () => { throw new Error('x'); } }));
    await esperar(); outro.stdin.write('\r'); await esperar();
    assert.match(lido(outro.lastFrame()), /Não foi possível gravar a opção/u);
});

/** A App nas Configurações, com o cursor na última linha (Vagas). */
async function nasVagas(extra = {}) {
    let valor = 'avisar'; const gravados = [];
    const a = render(h(App, { escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerDepoisDaHoraH: () => valor, gravarDepoisDaHoraH: v => { gravados.push(v); valor = v; }, ...extra }));
    const premir = async (...teclas) => { for (const t of teclas) { a.stdin.write(t); await esperar(t === '\u001B' ? 120 : 40); } };
    await esperar();
    await premir('c', '\u001B[B', '\u001B[B', '\u001B[B', '\u001B[B', '\u001B[B');
    return { premir, gravados, quadro: () => lido(a.lastFrame()), escolhida: () => opcaoEscolhida(semCores(a.lastFrame())) };
}

test('549: das Configurações abre-se, grava-se com o «sim», e volta-se à linha já com o valor novo', async () => {
    const m = await nasVagas();
    assert.equal(m.escolhida(), 'Vagas'); assert.match(m.quadro(), /Depois da hora H só avisar/u);
    await m.premir('\r');
    assert.match(m.quadro(), /continua à procura de vaga nela durante 7 dias/u);
    await m.premir('\u001B[B', '\r', 's', 'i', 'm');
    assert.deepEqual(m.gravados, []);
    await m.premir('\r');
    assert.deepEqual(m.gravados, ['inscrever']);
    assert.equal(m.escolhida(), 'Vagas'); assert.match(m.quadro(), /Depois da hora H inscrever-me/u);
    await m.premir('\r', '\u001B');
    assert.equal(m.escolhida(), 'Vagas', 'o Esc volta às Configurações');
    assert.equal(m.gravados.length, 1);
});

test('549: no ecrã das vagas as teclas são todas dele: um `q` ou um `?` a meio do «sim» não sai nem abre nada', () => {
    for (const tecla of ['q', '?', '/', 'i']) assert.equal(acaoDaTecla({ tecla, chave: {}, ecra: 'depois-da-hora-h', comAutopiloto: true }), null, tecla);
});

test('549: sem configuração, sem quem a grave ou perto da hora H, a linha diz porquê e não abre', async () => {
    const perto = ESTADOS_DEMO.find(e => e.janela);
    for (const [extra, texto] of [[{ lerDepoisDaHoraH: () => null }, /Depois da hora H indisponível/u], [{ gravarDepoisDaHoraH: undefined }, /Depois da hora H indisponível/u], [{ lerDepoisDaHoraH: () => { throw new Error('x'); } }, /Depois da hora H indisponível/u], ...(perto ? [[{ ler: () => perto }, /Depois da hora H fechado perto da hora H/u]] : [])]) {
        const m = await nasVagas(extra);
        assert.match(m.quadro(), texto);
        await m.premir('\r');
        assert.match(m.quadro(), texto, 'não abriu nada');
        cleanup();
    }
    assert.ok(perto, 'há um estado de demonstração perto da hora H');
});

test('549: o caminho no topo passa pelas Configurações, e a entrada liga a App ao config da pasta; o --demo não', async () => {
    assert.deepEqual(trilhoDoEcra({ ecra: 'depois-da-hora-h', anterior: 'configuracoes' }), ['Estado', 'Configurações', 'Vagas depois da hora H']);
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: () => true, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const props = async argv => {
        let p = null;
        await executar({
            argv, env: { TERM: 'xterm-256color' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(), lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTemTurmas: () => true, atualizarSozinho: async () => null, lerAutomacao: () => ({ plano: { ok: false }, estado: null, alvo: null, alvos: [] }),
            renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }), criarElementoDaApp: x => { p = x; return null; }
        });
        return p;
    };
    writeFileSync('config.json', JSON.stringify(CONFIG)); // a pasta vazia deste ficheiro de teste (cwd-isolado)
    try {
        const p = await props([]);
        assert.equal(p.lerDepoisDaHoraH(), 'avisar');
        p.gravarDepoisDaHoraH('nada');
        assert.equal(p.lerDepoisDaHoraH(), 'nada');
    } finally { rmSync('config.json', { force: true }); }
    const demo = await props(['--demo']);
    assert.equal(demo.gravarDepoisDaHoraH, undefined);
});
