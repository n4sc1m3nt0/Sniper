import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';

// R152: o ecrã tático desenha o que vem do núcleo (verificações sem dados, hora H de outro dia) e o `--tatico` passa a ler dados reais;
// os dez estados fixos do modelo ficam atrás do `--demo`.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraTatico, AppTatico, resumoDaProntidao } = await import('../src/ecra-tatico.js');
const { estadoTaticoReal, VERIFICACOES } = await import('../src/dados-tatico-real.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');

const texto = quadro => quadro.replace(/\u001B\[[0-9;]*m/g, '');
const pausa = ms => new Promise(r => setTimeout(r, ms));
const real = (extra = {}, opcoes = {}) => estadoTaticoReal({
    agendador: { versao: 1, pid: 1, fase: 'espera', modo: 'simulacao', horaH: '2027-02-15T11:00:00.000Z', pontos: [], prontidao: ['Computador', 'Rede e relógio', 'Monitor e avisos'].map(nome => ({ nome, ok: true })), ...extra },
    agora: new Date('2026-12-01T14:32:00.000Z'), fuso: 'UTC', pidVivo: () => true, ...opcoes
});

test('prontidão com «sem dados»: nem «✓ 6/6» nem «✓» onde o núcleo não verificou', () => {
    const e = real();
    const resumo = resumoDaProntidao(e.prontidao);
    assert.equal(resumo.ok, null);
    assert.match(resumo.texto, /3\/6/);
    assert.match(resumo.texto, /Sessão, Horários, Página/);
    assert.doesNotMatch(resumo.texto, /✓ 6\/6/);
    assert.deepEqual(resumoDaProntidao(VERIFICACOES.map(nome => ({ nome, ok: true }))), { ok: true, texto: '✓ 6/6' });
    assert.deepEqual(resumoDaProntidao([{ nome: 'Rede e relógio', ok: false }, { nome: 'Sessão', ok: null }]), { ok: false, texto: '✗ Rede e relógio' });
});

test('ecrã completo: as três verificações sem dados aparecem apagadas e sem marca, e a contagem é 3/6', () => {
    const quadro = texto(render(h(EcraTatico, { estado: real(), colunas: 100, linhas: 30 })).lastFrame());
    assert.match(quadro, /PRONTIDÃO\s+3\/6/);
    assert.match(quadro, /✓ Computador/);
    assert.match(quadro, /· Sessão/);
    assert.doesNotMatch(quadro, /[✓✗] Sessão/);
});

test('ecrã completo e compacto: a hora H de outro dia mostra o dia, não «hoje»', () => {
    for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
        const quadro = texto(render(h(EcraTatico, { estado: real(), colunas, linhas })).lastFrame());
        assert.match(quadro, /15\/02 · 11:00/, `${colunas}×${linhas}`);
        assert.doesNotMatch(quadro, /hoje · 11:00/, `${colunas}×${linhas}`);
    }
    assert.match(texto(render(h(EcraTatico, { estado: real({}, { agora: new Date('2027-02-15T10:00:00.000Z') }), colunas: 100, linhas: 30 })).lastFrame()), /hoje · 11:00/);
    assert.match(texto(render(h(EcraTatico, { estado: ESTADOS_TATICOS[0], colunas: 100, linhas: 30 })).lastFrame()), /hoje · 16:46/, 'os estados fixos continuam a dizer «hoje»');
});

test('compacto: uma segunda linha da situação vazia não deixa um « · » solto', () => {
    const inscrever = real({ fase: 'inscrever', modo: 'gravacao', horaH: '2026-12-01T14:00:00.000Z' });
    assert.equal(inscrever.situacao[1], '');
    const quadro = texto(render(h(EcraTatico, { estado: inscrever, colunas: 80, linhas: 24 })).lastFrame());
    assert.match(quadro, /SITUAÇÃO\s+A inscrever\s*$/m);
});

test('AppTatico com `ler`: mostra os dados reais, atualiza ao vivo e as setas já não mudam de estado', async () => {
    let n = 0;
    const ler = () => real({}, { agora: new Date(Date.UTC(2026, 11, 1, 14, 32, n++)) });
    const { lastFrame, stdin, unmount } = render(h(AppTatico, { ler, intervaloMs: 100 }));
    try { // desmontar sempre: uma asserção vermelha não pode deixar o intervalo a correr
        assert.match(texto(lastFrame()), /A aguardar a hora H/);
        stdin.write('\u001B[C');
        await pausa(250);
        assert.match(texto(lastFrame()), /A aguardar a hora H/, 'a seta não leva ao modelo');
        assert.doesNotMatch(texto(lastFrame()), /Um alvo incerto/);
        assert.ok(n >= 2, 'voltou a ler');
    } finally { unmount(); }
});

test('AppTatico: se a leitura lançar, o ecrã diz que não há dados em vez de rebentar', async () => {
    const { lastFrame, unmount } = render(h(AppTatico, { ler: () => { throw new Error('rebentou /Users/dono/segredo'); }, intervaloMs: 100 }));
    try {
        assert.match(texto(lastFrame()), /SEM DADOS/);
        assert.doesNotMatch(texto(lastFrame()), /segredo|Users/);
    } finally { unmount(); }
});

test('AppTatico sem `ler` (o --demo): os dez estados do modelo, com ← →', async () => {
    const { lastFrame, stdin, unmount } = render(h(AppTatico, {}));
    try {
        assert.match(texto(lastFrame()), /Pronto para a hora H/);
        stdin.write('\u001B[C');
        await pausa(30);
        assert.match(texto(lastFrame()), /Um alvo incerto/);
    } finally { unmount(); }
});

test('--demo: opção sem valor, só faz sentido com --tatico; o desconhecido continua a dizer as opções', () => {
    assert.equal(lerArgumentos(['--tatico', '--demo']).demo, true);
    assert.equal(lerArgumentos(['--tatico']).demo, false);
    assert.match(lerArgumentos(['--nao-existe']).erro, /--demo/);
});

test('entrada: o --tatico recebe `ler` (dados reais, com os caminhos pedidos); com --demo não recebe', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async (argv, extra = {}) => {
        const props = [];
        const pedidos = [];
        await executar({
            argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            lerTatico: opcoes => { pedidos.push(opcoes); return { id: 'real' }; },
            renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
            criarElementoTatico: p => { props.push(p); return null; }, ...extra
        });
        return { props: props[0], pedidos };
    };
    const real = await correr(['--tatico', '--estado', 'meu-estado.json', '--registo', 'meu.log']);
    assert.equal(typeof real.props.ler, 'function');
    assert.deepEqual(real.props.ler(), { id: 'real' });
    assert.equal(real.pedidos[0].caminhoEstado, 'meu-estado.json');
    assert.equal(real.pedidos[0].caminhoRegisto, 'meu.log');
    assert.ok(real.pedidos[0].agora instanceof Date, 'o relógio é lido a cada leitura');
    const demo = await correr(['--tatico', '--demo']);
    assert.equal(demo.props.ler, undefined);
});
