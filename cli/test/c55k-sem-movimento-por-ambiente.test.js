import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

// C5.5k (AC-U12, R388): o que o `--no-motion` faz (sem spinner nem brilho) também se pede pela variável de ambiente `SNIPER_NO_MOTION` e, no macOS,
// pela preferência «Reduzir movimento» do sistema (`defaults read com.apple.universalaccess reduceMotion`). A opção, a variável e a preferência somam-se.
// A preferência é lida só no macOS, só se o ecrã vai desenhar-se e só se nada pediu já o silêncio; qualquer falha da leitura conta como «não pedida».
// Provar com um leitor de ecrã e ler a preferência num macOS a sério é do dono (G-31); aqui o leitor é sempre um falso.
process.env.FORCE_COLOR = '3';
const { executar } = await import('../src/entrada.js');
const { semMovimentoPedido, movimentoReduzidoDoSistema } = await import('../src/movimento.js');
const { textoDeAjudaDaLinha } = await import('../src/ajuda-da-linha.js');

test('semMovimentoPedido: a opção, a variável SNIPER_NO_MOTION e a preferência do sistema somam-se', () => {
    const nunca = () => { throw new Error('não devia ler a preferência'); };
    assert.equal(semMovimentoPedido({ opcao: true, env: {}, lerSistema: nunca }), true);
    assert.equal(semMovimentoPedido({ opcao: false, env: { SNIPER_NO_MOTION: '1' }, lerSistema: nunca }), true);
    assert.equal(semMovimentoPedido({ opcao: false, env: { SNIPER_NO_MOTION: 'true' }, lerSistema: nunca }), true);
    assert.equal(semMovimentoPedido({ opcao: false, env: {}, lerSistema: () => true }), true);
    assert.equal(semMovimentoPedido({ opcao: false, env: {}, lerSistema: () => false }), false);
});

test('semMovimentoPedido: a variável vazia, 0, false e no não pedem nada; a leitura que falha conta como «não pedida»', () => {
    for (const valor of ['', '0', 'false', 'no', 'FALSE', ' 0 ']) {
        assert.equal(semMovimentoPedido({ opcao: false, env: { SNIPER_NO_MOTION: valor }, lerSistema: () => false }), false, JSON.stringify(valor));
    }
    assert.equal(semMovimentoPedido({ opcao: false, env: {}, lerSistema: () => { throw new Error('sem acesso'); } }), false);
});

test('movimentoReduzidoDoSistema: só no macOS, lê reduceMotion, e qualquer falha é «não»', () => {
    const chamadas = [];
    const executarFalso = resposta => (cmd, args) => { chamadas.push([cmd, ...args]); if (resposta instanceof Error) throw resposta; return resposta; };
    assert.equal(movimentoReduzidoDoSistema({ plataforma: 'darwin', executar: executarFalso('1\n') }), true);
    assert.deepEqual(chamadas[0], ['defaults', 'read', 'com.apple.universalaccess', 'reduceMotion']);
    assert.equal(movimentoReduzidoDoSistema({ plataforma: 'darwin', executar: executarFalso('0\n') }), false);
    assert.equal(movimentoReduzidoDoSistema({ plataforma: 'darwin', executar: executarFalso('talvez') }), false);
    assert.equal(movimentoReduzidoDoSistema({ plataforma: 'darwin', executar: executarFalso(new Error('não existe')) }), false);
    chamadas.length = 0;
    assert.equal(movimentoReduzidoDoSistema({ plataforma: 'linux', executar: executarFalso('1\n') }), false);
    assert.equal(movimentoReduzidoDoSistema({ plataforma: 'win32', executar: executarFalso('1\n') }), false);
    assert.deepEqual(chamadas, [], 'fora do macOS não corre nada');
});

const tty = (escrever = () => true) => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: escrever, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function correr({ argv = [], env = { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, lerMovimentoReduzido }) {
    const props = [];
    const codigo = await executar({
        argv, env, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(), lerMovimentoReduzido,
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElementoDaApp: p => { props.push(p); return null; },
        agora: () => new Date(2026, 11, 10, 9, 41, 7)
    });
    return { codigo, props };
}

test('executar: a app recebe semMovimento com a opção, com a variável ou com a preferência do sistema, e sem nada recebe falso', async () => {
    const livre = () => false;
    assert.equal((await correr({ lerMovimentoReduzido: livre })).props[0].semMovimento, false);
    assert.equal((await correr({ argv: ['--no-motion'], lerMovimentoReduzido: livre })).props[0].semMovimento, true);
    assert.equal((await correr({ env: { TERM: 'xterm-256color', COLORTERM: 'truecolor', SNIPER_NO_MOTION: '1' }, lerMovimentoReduzido: livre })).props[0].semMovimento, true);
    assert.equal((await correr({ lerMovimentoReduzido: () => true })).props[0].semMovimento, true);
});

test('executar: não lê a preferência do sistema se o silêncio já foi pedido nem quando só se escreve texto', async () => {
    let leituras = 0;
    const contar = () => { leituras++; return false; };
    await correr({ argv: ['--no-motion'], lerMovimentoReduzido: contar });
    await correr({ env: { TERM: 'xterm-256color', SNIPER_NO_MOTION: '1' }, lerMovimentoReduzido: contar });
    await correr({ argv: ['--texto'], lerMovimentoReduzido: contar });
    await correr({ env: { TERM: 'dumb' }, lerMovimentoReduzido: contar });
    assert.equal(leituras, 0);
    await correr({ lerMovimentoReduzido: contar });
    assert.equal(leituras, 1, 'só quando o ecrã se desenha e nada pediu já o silêncio');
});

test('`--help` diz da variável e da preferência do sistema', () => {
    const ajuda = textoDeAjudaDaLinha().replace(/\s+/g, ' ');
    assert.match(ajuda, /SNIPER_NO_MOTION/);
    assert.match(ajuda, /Reduzir movimento/);
});
