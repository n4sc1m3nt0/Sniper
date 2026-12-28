import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync, readdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { createElement as h } from 'react';

// A6-2b (D209, D318, D328 a D333): a ligação sem desenho. `entrada.js` dá à app `lerConta` e `armarGravacao` (o `sim: true` fixo está só ali), a app passa-os ao
// `FluxoAutopiloto` e o fluxo lê a conta quando o config.json é escrito. Nada chama ainda `armarGravacao`: o ecrã que pede o «sim» é a A6-2c. Sem os props, o ecrã é o de antes.
// Tudo corre na pasta temporária do teste (`cwd-isolado`), com contas inventadas; nunca se grava a sério (regra 1).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { executar } = await import('../src/entrada.js');
const { armarEResultado } = await import('../src/armar-gravacao.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const UCS = ['UC 01000068 Análise Matemática I', 'UCs: 1'];
const PROPOSTA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];
const ENV = 'INFORESTUDANTE_USER=a12345\nINFORESTUDANTE_PASS=segredo-inventado-xyz\nDRY_RUN=true\n';

test('armarEResultado: o que a escrita devolve vira «mudou»; um erro vira só o código (cortado), nunca a mensagem', () => {
    assert.deepEqual(armarEResultado(() => ({ mudou: true })), { mudou: true });
    assert.deepEqual(armarEResultado(() => ({ mudou: false })), { mudou: false });
    assert.deepEqual(armarEResultado(() => ({})), { mudou: false });
    const comCodigo = Object.assign(new Error('segredo-inventado-xyz'), { codigo: 'sem-espaco' });
    assert.deepEqual(armarEResultado(() => { throw comCodigo; }), { erro: 'sem-espaco' });
    assert.deepEqual(armarEResultado(() => { throw new Error('segredo-inventado-xyz'); }), { erro: 'erro-de-escrita' });
    assert.deepEqual(armarEResultado(() => { throw 'texto solto'; }), { erro: 'erro-de-escrita' });
    const longo = Object.assign(new Error('x'), { codigo: 'a'.repeat(200) });
    assert.equal(armarEResultado(() => { throw longo; }).erro.length, 40);
    assert.ok(!JSON.stringify(armarEResultado(() => { throw comCodigo; })).includes('segredo'));
});

const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function correrEntrada(argv, extra = {}) {
    const props = [];
    await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null, lerDryRun: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElementoDaApp: p => { props.push(p); return null; }, ...extra
    });
    return props[0];
}

test('entrada: a app recebe `lerConta` e `armarGravacao`; com --demo não recebe nenhum', async () => {
    const normal = await correrEntrada([]);
    assert.equal(typeof normal.lerConta, 'function');
    assert.equal(typeof normal.armarGravacao, 'function');
    const demo = await correrEntrada(['--demo']);
    assert.equal(demo.lerConta, undefined);
    assert.equal(demo.armarGravacao, undefined);
});

test('entrada: os props de origem leem e escrevem o .env da pasta atual; `armarGravacao` escreve `DRY_RUN=false` só pela função da A6-1, com o «sim» posto aqui', async () => {
    const props = await correrEntrada([]);
    try {
        assert.deepEqual(props.lerConta(), { utilizador: null }, 'sem .env, sem conta');
        assert.throws(() => props.armarGravacao(), err => err.codigo === 'sem-env', 'sem .env não cria nenhum');
        assert.equal(existsSync('.env'), false);
        writeFileSync('.env', ENV, { mode: 0o600 });
        assert.deepEqual(props.lerConta(), { utilizador: 'a12345' });
        assert.deepEqual(props.armarGravacao(), { mudou: true });
        assert.match(readFileSync('.env', 'utf8'), /^DRY_RUN=false$/m);
        assert.doesNotMatch(readFileSync('.env', 'utf8'), /DRY_RUN=true/);
        assert.deepEqual(readdirSync('.').filter(f => f.startsWith('.env')), ['.env'], 'sem temporários');
    } finally { rmSync('.env', { force: true }); }
});

test('entrada: os leitores e escritores injetados chegam à app tal como foram dados', async () => {
    const lerConta = () => ({ utilizador: 'x' });
    const armarGravacao = () => ({ mudou: false });
    const props = await correrEntrada([], { lerConta, armarGravacao });
    assert.equal(props.lerConta, lerConta);
    assert.equal(props.armarGravacao, armarGravacao);
});

test('o `sim: true` que arma a gravação real está numa só linha de código de toda a CLI, e é a de `entrada.js`', () => {
    const src = new URL('../src/', import.meta.url);
    const linhas = [];
    for (const f of readdirSync(src).filter(n => n.endsWith('.js'))) {
        readFileSync(new URL(f, src), 'utf8').split('\n').forEach((l, i) => {
            if (/\bsim:\s*true\b/.test(l) && !/^\s*(\/\/|\*)/.test(l)) linhas.push(`${f}:${i + 1}`);
        });
    }
    assert.equal(linhas.length, 1, linhas.join(', '));
    assert.match(linhas[0], /^entrada\.js:/);
    const fluxo = readFileSync(new URL('ecra-autopiloto.js', src), 'utf8');
    assert.doesNotMatch(fluxo, /escreverModoGravacaoReal/, 'o fluxo não conhece a função que escreve false');
});

async function ateAoConfigEscrito({ escrito = true, props = {} } = {}) {
    const f = { pedido: null };
    const lancar = pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    const a = render(h(FluxoAutopiloto, {
        modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar() {}, semMovimento: true,
        lerModoEnv: () => 'simulacao-escrita', escreverModo: () => ({ criado: false, mudou: false }), ...props
    }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    await escrever('sim'); await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER); // Beta D3: a única UC já vem marcada
    for (const l of PROPOSTA) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); await premir(ENTER); // Beta D4: a proposta não traz a hora H; Enter vazio deixa-a como está
    await escrever('sim');
    const antes = quadro();
    await premir(ENTER);
    f.pedido.aoLinha(escrito ? 'Config escrito. Cópia anterior: nenhuma.' : 'Nada escrito: config-invalida');
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro, premir, escrever, antes };
}

test('o fluxo lê a conta uma só vez, quando o config.json é escrito, e nunca arma: `armarGravacao` fica por chamar', async () => {
    const chamadas = { conta: 0, armar: 0 };
    const props = { lerConta: () => { chamadas.conta++; return { utilizador: 'a12345' }; }, armarGravacao: () => { chamadas.armar++; return { mudou: true }; } };
    const t = await ateAoConfigEscrito({ props });
    assert.equal(chamadas.conta, 1);
    assert.match(t.quadro(), /Configuração guardada/);
    await t.premir('x'); await t.premir('\u007F');
    await t.escrever('sim'); await t.premir(ENTER);
    assert.equal(chamadas.armar, 0, 'nem o «sim» do feito arma: o ecrã que o pede é a A6-2c');
    assert.equal(chamadas.conta, 1, 'a conta não se lê outra vez');
    assert.doesNotMatch(t.quadro(), /a12345/, 'ainda nada mostra a conta');
});

test('sem o config.json escrito a conta não se lê; um leitor que falha não estraga o ecrã', async () => {
    const chamadas = { conta: 0 };
    const nao = await ateAoConfigEscrito({ escrito: false, props: { lerConta: () => { chamadas.conta++; return { utilizador: 'a12345' }; }, armarGravacao: () => ({ mudou: true }) } });
    assert.equal(chamadas.conta, 0);
    assert.doesNotMatch(nao.quadro(), /Configuração guardada/);
    const falha = await ateAoConfigEscrito({ props: { lerConta: () => { throw new Error('segredo-inventado-xyz'); }, armarGravacao: () => ({ mudou: true }) } });
    assert.match(falha.quadro(), /Configuração guardada/);
    assert.doesNotMatch(falha.quadro(), /segredo/);
});

test('com ou sem os props o ecrã é o mesmo, no pedido e no «feito»', async () => {
    const sem = await ateAoConfigEscrito();
    const com = await ateAoConfigEscrito({ props: { lerConta: () => ({ utilizador: 'a12345' }), armarGravacao: () => ({ mudou: true }) } });
    assert.equal(com.antes, sem.antes);
    assert.equal(com.quadro(), sem.quadro());
});

test('na App: o `lerConta` e o `armarGravacao` da App chegam ao fluxo do iA (a conta lê-se ao escrever o config; nada arma)', async () => {
    const { App } = await import('../src/app.js');
    const f = { pedido: null, conta: 0, armar: 0 };
    const a = render(h(App, {
        lancarAutopiloto: pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; },
        escreverCredenciais: () => ({ criado: true }), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        lerModoEnv: () => 'simulacao-escrita', escreverModo: () => ({ criado: false, mudou: false }),
        lerConta: () => { f.conta++; return { utilizador: 'a12345' }; }, armarGravacao: () => { f.armar++; return { mudou: true }; },
        semMovimento: true
    }));
    const premir = async t => { a.stdin.write(t); await esperar(60); };
    try {
        await premir('i');
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        for (const l of UCS) f.pedido.aoLinha(l);
        f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80);
        await premir(ENTER); await premir(ENTER); // Beta D3: a única UC já vem marcada
        for (const l of PROPOSTA) f.pedido.aoLinha(l);
        f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80); await premir(ENTER); // Beta D4: a proposta não traz a hora H; Enter vazio deixa-a como está
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        assert.equal(f.conta, 0, 'antes de o config ser escrito não se lê');
        f.pedido.aoLinha('Config escrito. Cópia anterior: nenhuma.');
        f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80);
        assert.match(semCor(a.lastFrame()), /Configuração guardada/);
        assert.equal(f.conta, 1);
        assert.equal(f.armar, 0);
    } finally { a.unmount(); }
});
