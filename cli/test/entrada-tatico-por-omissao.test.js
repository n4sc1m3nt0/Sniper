// T7 (D181, D182): `npm run cli` arranca o ecrã tático; as opções do estilo antigo deixam de existir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

process.env.FORCE_COLOR = '3';
const { lerArgumentos, executar } = await import('../src/entrada.js');

function tty() {
    const saida = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, escrito: '', setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    saida.write = (texto, ...resto) => { saida.escrito += texto; resto.find(r => typeof r === 'function')?.(); return true; }; // o Ink espera o fim da escrita para sair
    return saida;
}
const ENV_24 = { TERM: 'xterm-256color', COLORTERM: 'truecolor' };
const ENV_256 = { TERM: 'xterm-256color' };

async function correr({ argv = [], env = ENV_24 } = {}) {
    const stderr = tty(), stdout = tty();
    const usados = [];
    const props = {};
    const codigo = await executar({
        argv, env, stdin: tty(), stdout, stderr, sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }),
        lerAutomacao: () => ({ plano: { ok: false } }), fundoDoTerminal: () => null,
        renderizar: () => { usados.push('renderizar'); return { waitUntilExit: async () => {}, unmount() {} }; },
        criarElemento: () => { usados.push('antigo'); return null; },
        criarElementoTatico: p => { usados.push('tatico'); props.tatico = p; return null; },
        criarElementoMockup: () => { usados.push('mockup'); return null; },
        criarElementoFundos: () => { usados.push('fundos'); return null; }
    });
    return { codigo, usados, props, stderr: stderr.escrito, stdout: stdout.escrito };
}

test('lerArgumentos: sem opções o ecrã é o tático; --tatico continua aceite; --mockup e --fundos não são o tático', () => {
    assert.equal(lerArgumentos([]).tatico, true);
    assert.equal(lerArgumentos(['--tatico']).tatico, true);
    assert.equal(lerArgumentos(['--mockup']).tatico, false);
    assert.equal(lerArgumentos(['--fundos']).tatico, false);
    assert.equal(lerArgumentos(['--demo']).demo, true);
});

test('lerArgumentos: --tema e --compact dão «já não existe», com ou sem valor (D182)', () => {
    for (const argv of [['--tema', 'claro'], ['--tema', 'roxo'], ['--tema'], ['--compact']]) {
        const r = lerArgumentos(argv);
        assert.match(r.erro ?? '', /já não existe/, argv.join(' '));
        assert.match(r.erro ?? '', /--(tema|compact)/);
    }
    assert.equal(lerArgumentos(['--cores', '24']).erro, null, '--cores continua');
    assert.doesNotMatch(lerArgumentos(['--coisa']).erro, /--tema|--compact/, 'a lista de opções já não as sugere');
});

test('executar: --tema e --compact dão código 2 e nada se desenha', async () => {
    for (const argv of [['--tema', 'claro'], ['--compact']]) {
        const r = await correr({ argv });
        assert.equal(r.codigo, 2);
        assert.match(r.stderr, /já não existe/);
        assert.deepEqual(r.usados, []);
    }
});

test('executar: sem opções, num terminal de 24 bits, desenha o tático (e só ele)', async () => {
    const r = await correr();
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.usados, ['tatico', 'renderizar']);
    assert.equal(typeof r.props.tatico.ler, 'function', 'dados reais, não o --demo');
});

test('executar: sem opções e sem 24 bits avisa e sai com 1, sem recuar ao estilo antigo (D181)', async () => {
    const r = await correr({ env: ENV_256 });
    assert.equal(r.codigo, 1);
    assert.match(r.stderr, /24 bits/);
    assert.deepEqual(r.usados, []);
});

test('executar: --cores 24 faz o tático arrancar num terminal que não o anuncia', async () => {
    const r = await correr({ argv: ['--cores', '24'], env: ENV_256 });
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.usados, ['tatico', 'renderizar']);
});

test('executar: --demo sem --tatico usa os estados fixos do modelo', async () => {
    const r = await correr({ argv: ['--demo'] });
    assert.equal(r.props.tatico.ler, undefined);
});

test('executar: --mockup e --fundos mantêm-se até à T8 e não exigem 24 bits', async () => {
    const mockup = await correr({ argv: ['--mockup'], env: ENV_256 });
    assert.equal(mockup.codigo, 0);
    assert.deepEqual(mockup.usados, ['mockup', 'renderizar']);
    const fundos = await correr({ argv: ['--fundos'], env: ENV_256 });
    assert.equal(fundos.codigo, 0);
    assert.deepEqual(fundos.usados, ['fundos', 'renderizar']);
});

test('executar: sem terminal interativo continua o texto simples, sem exigir 24 bits nem desenhar', async () => {
    const stdout = Object.assign(tty(), { isTTY: false });
    const usados = [];
    const codigo = await executar({
        argv: [], env: ENV_256, stdin: tty(), stdout, stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        renderizar: () => { usados.push('renderizar'); }
    });
    assert.equal(codigo, 0);
    assert.deepEqual(usados, []);
    assert.match(stdout.escrito, /Sniper/);
});

// O terminal fica restaurado com o ecrã tático a sério (o estilo antigo é testado em entrada.test.js até à T8).
const ENTRAR = '\u001B[?1049h', SAIR = '\u001B[?1049l', ATIVAR = '\u001B[?1000h', DESATIVAR = '\u001B[?1006l\u001B[?1000l';
const espera = ms => new Promise(r => setTimeout(r, ms));
function terminalReal(argv) {
    const stdin = Object.assign(new EventEmitter(), { isTTY: true, dados: null, escrever(d) { this.dados = d; this.emit('readable'); this.emit('data', d); }, read() { const d = this.dados; this.dados = null; return d; }, setEncoding() {}, setRawMode() {}, resume() {}, pause() {}, ref() {}, unref() {} });
    const stdout = tty(), sinais = new EventEmitter();
    const execucao = executar({
        argv, env: ENV_24, stdin, stdout, stderr: tty(), sinais, fundoDoTerminal: () => null,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }), lerAutomacao: () => ({ plano: { ok: false } })
    });
    const vivo = setInterval(() => {}, 1000); // num terminal a sério o stdin mantém o processo vivo; aqui não
    return { stdin, stdout, sinais, execucao: execucao.finally(() => clearInterval(vivo)) };
}

test('executar a sério: o tático entra no ecrã alternativo, «q» sai, repõe o terminal e desliga o rato', async () => {
    const t = terminalReal(['--demo']);
    await espera(150);
    assert.ok(t.stdout.escrito.includes(ENTRAR), 'ecrã alternativo');
    t.stdin.escrever('q');
    assert.equal(await t.execucao, 0);
    assert.ok(t.stdout.escrito.includes(SAIR));
    assert.ok(t.stdout.escrito.lastIndexOf(DESATIVAR) > t.stdout.escrito.lastIndexOf(ATIVAR), 'rato desligado depois de ligado');
    assert.equal(t.sinais.listenerCount('SIGTERM'), 0, 'sinais libertados');
});

test('executar a sério: SIGTERM no tático devolve 143 e repõe o terminal', async () => {
    const t = terminalReal(['--demo']);
    await espera(150);
    t.sinais.emit('SIGTERM');
    assert.equal(await t.execucao, 143);
    assert.ok(t.stdout.escrito.includes(SAIR));
    assert.ok(t.stdout.escrito.includes(DESATIVAR));
});
