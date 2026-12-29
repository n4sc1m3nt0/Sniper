// T7 (D181, D182): `npm run cli` arranca o ecrã; as opções do estilo antigo deixam de existir.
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
        renderizar: (_el, opcoes) => { usados.push('renderizar'); props.opcoes = opcoes; return { waitUntilExit: async () => {}, unmount() {} }; },
        criarElementoDaApp: p => { usados.push('app'); props.app = p; return null; }
    });
    return { codigo, usados, props, stderr: stderr.escrito, stdout: stdout.escrito };
}

test('lerArgumentos: --tatico, --mockup e --fundos já não existem e são opções desconhecidas (D182)', () => {
    assert.equal(lerArgumentos([]).erro, null);
    for (const nome of ['--tatico', '--mockup', '--fundos']) assert.match(lerArgumentos([nome]).erro, new RegExp(`desconhecido.*${nome}`));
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

test('executar: sem opções, num terminal de 24 bits, desenha o aspeto atual (e só ele)', async () => {
    const r = await correr();
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.usados, ['app', 'renderizar']);
    assert.equal(typeof r.props.app.ler, 'function', 'dados reais, não o --demo');
});

test('executar: sem opções e em 256 cores desenha o ecrã, sem aviso e sem recuar ao estilo antigo (D181; C5.5d, D374)', async () => {
    const r = await correr({ env: ENV_256 });
    assert.equal(r.codigo, 0);
    assert.equal(r.stderr, '');
    assert.deepEqual(r.usados, ['app', 'renderizar']);
});

test('executar: pede ao Ink o modo interativo, mesmo com CI=true no ambiente (R494: sem isto, o Ink 8 num CI não desenha o ecrã)', async () => {
    const r = await correr({ env: ENV_256 });
    assert.equal(r.props.opcoes?.interactive, true);
    assert.equal(r.props.opcoes?.alternateScreen, true);
});

test('executar: --cores 24 faz o aspeto atual arrancar num terminal que não o anuncia', async () => {
    const r = await correr({ argv: ['--cores', '24'], env: ENV_256 });
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.usados, ['app', 'renderizar']);
});

test('executar: --demo usa os estados fixos do modelo', async () => {
    const r = await correr({ argv: ['--demo'] });
    assert.equal(r.props.app.ler, undefined);
});

test('executar: --mockup e --fundos dão código 2 e nada se desenha', async () => {
    for (const argv of [['--mockup'], ['--fundos']]) {
        const r = await correr({ argv, env: ENV_256 });
        assert.equal(r.codigo, 2);
        assert.match(r.stderr, /desconhecido/);
        assert.deepEqual(r.usados, []);
    }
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
    assert.match(stdout.escrito, /sniper/);
});

// O terminal fica restaurado com o ecrã a sério (o estilo antigo é testado em entrada.test.js até à T8).
const ENTRAR = '\u001B[?1049h', SAIR = '\u001B[?1049l', ATIVAR = '\u001B[?1000h', DESATIVAR = '\u001B[?1006l\u001B[?1000l';
const espera = ms => new Promise(r => setTimeout(r, ms));
// Espera pela condição (e não por um tempo fixo): num runner lento o Ink demora mais de 150 ms a desenhar.
async function ate(condicao, descricao, limite = 10000) {
    const fim = Date.now() + limite;
    while (!condicao()) {
        if (Date.now() > fim) throw new Error(`tempo esgotado à espera de: ${descricao}`);
        await espera(10);
    }
}
const ecraPronto = t => ate(() => t.stdout.escrito.includes(ENTRAR), 'o ecrã alternativo');
// Se uma asserção falhar a meio, o ecrã tem de sair na mesma; senão o intervalo e o Ink mantêm o processo vivo e o `node --test` nunca termina.
async function comTerminal(argv, corpo, extra = {}) {
    const t = terminalReal(argv, extra);
    try { await corpo(t); } finally { t.sinais.emit('SIGTERM'); await Promise.race([t.execucao.catch(() => {}), espera(2000)]); }
}
function terminalReal(argv, extra = {}) {
    const stdin = Object.assign(new EventEmitter(), { isTTY: true, dados: null, escrever(d) { this.dados = d; this.emit('readable'); this.emit('data', d); }, read() { const d = this.dados; this.dados = null; return d; }, setEncoding() {}, setRawMode() {}, resume() {}, pause() {}, ref() {}, unref() {} });
    const stdout = tty(), sinais = new EventEmitter();
    const execucao = executar({
        argv, env: ENV_24, stdin, stdout, stderr: tty(), sinais, fundoDoTerminal: () => null,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }), lerAutomacao: () => ({ plano: { ok: false } }), ...extra
    });
    const vivo = setInterval(() => {}, 1000); // num terminal a sério o stdin mantém o processo vivo; aqui não
    return { stdin, stdout, sinais, execucao: execucao.finally(() => clearInterval(vivo)) };
}

test('executar a sério: o aspeto atual entra no ecrã alternativo, Ctrl+C duas vezes sai, repõe o terminal e desliga o rato', async () => {
    await comTerminal(['--demo'], async t => {
        await ecraPronto(t);
        t.stdin.escrever('\u0003'); await new Promise(r => setTimeout(r, 40)); t.stdin.escrever('\u0003');
        assert.equal(await t.execucao, 0);
        assert.ok(t.stdout.escrito.includes(SAIR));
        assert.ok(t.stdout.escrito.lastIndexOf(DESATIVAR) > t.stdout.escrito.lastIndexOf(ATIVAR), 'rato desligado depois de ligado');
        assert.equal(t.sinais.listenerCount('SIGTERM'), 0, 'sinais libertados');
    });
});

test('executar a sério: SIGTERM no aspeto atual devolve 143 e repõe o terminal', async () => {
    await comTerminal(['--demo'], async t => {
        await ecraPronto(t);
        t.sinais.emit('SIGTERM');
        assert.equal(await t.execucao, 143);
        assert.ok(t.stdout.escrito.includes(SAIR));
        assert.ok(t.stdout.escrito.includes(DESATIVAR));
    });
});

test('executar a sério: Ctrl+C no aspeto atual devolve 0, repõe o terminal e não deixa nenhum resumo no ecrã normal (R219)', async () => {
    await comTerminal(['--demo'], async t => {
        await ecraPronto(t);
        t.stdin.escrever('\u0003'); await new Promise(r => setTimeout(r, 40)); t.stdin.escrever('\u0003');
        await t.execucao;
        assert.ok(t.stdout.escrito.includes(SAIR));
        assert.doesNotMatch(t.stdout.escrito.slice(t.stdout.escrito.lastIndexOf(SAIR)), /sniper ·|Próxima ação|Confirmadas|Registo:|SIMULAÇÃO/u, 'depois de sair do ecrã alternativo não se escreve nada');
    });
});

for (const [sinal, codigo] of [['SIGINT', 130], ['SIGHUP', 129]]) {
    test(`executar a sério: ${sinal} no aspeto atual devolve ${codigo}, repõe o terminal e liberta o sinal`, async () => {
        await comTerminal(['--demo'], async t => {
            await ecraPronto(t);
            t.sinais.emit(sinal);
            assert.equal(await t.execucao, codigo);
            assert.ok(t.stdout.escrito.includes(SAIR));
            assert.equal(t.sinais.listenerCount(sinal), 0);
        });
    });
}

test('um erro dentro do ecrã repõe o terminal, diz o erro no stderr e devolve 1', async () => {
    const stderr = tty(), stdout = tty(), sinais = new EventEmitter();
    const codigo = await executar({
        argv: ['--demo'], env: ENV_24, stdin: tty(), stdout, stderr, sinais, fundoDoTerminal: () => null,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }), lerAutomacao: () => ({ plano: { ok: false } }),
        criarElementoDaApp: () => { throw new Error('rebentou por dentro'); }
    });
    assert.equal(codigo, 1);
    assert.match(stderr.escrito, /rebentou por dentro/);
    assert.ok(stdout.escrito.includes(DESATIVAR), 'o rato nunca fica ligado');
    assert.equal(sinais.listenerCount('SIGTERM'), 0);
});

test('o aspeto atual só lê: a leitura dos dados reais recebe só caminhos, a hora e o ambiente, e nunca se escreve no estado nem no registo', async () => {
    const chamadas = [];
    await comTerminal([], async t => {
        await ate(() => chamadas.length >= 1, 'a primeira leitura');
        t.stdin.escrever('\u0003'); await new Promise(r => setTimeout(r, 40)); t.stdin.escrever('\u0003');
        await t.execucao;
        assert.ok(chamadas.length >= 1, 'leu pelo menos uma vez');
        for (const c of chamadas) assert.deepEqual(Object.keys(c).sort(), ['agora', 'caminhoEstado', 'caminhoRegisto', 'env']);
    }, { lerReais: opcoes => { chamadas.push(opcoes); return { erro: 'sem dados' }; }, intervaloMs: 50 });
});
