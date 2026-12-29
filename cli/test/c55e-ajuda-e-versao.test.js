import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

// C5.5e (AC-U7, R379): `--help` (opções e teclas) e `--version` (a `APP_VERSION`) escrevem no stdout e saem com 0,
// em qualquer terminal e sem ler dados nem desenhar nada. `-h` e `-v` são os atalhos.
const { executar, lerArgumentos } = await import('../src/entrada.js');
const { textoDeAjudaDaLinha } = await import('../src/ajuda-da-linha.js');
const { APP_VERSION } = await import('../../version.mjs');

const tty = (escrever = () => true) => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: escrever, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });

async function correr(argv, { interativo = true } = {}) {
    const saida = [];
    const erros = [];
    const usados = [];
    const codigo = await executar({
        argv, versao: APP_VERSION, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' },
        stdin: interativo ? tty() : { isTTY: false }, stdout: interativo ? tty(t => { saida.push(String(t)); return true; }) : { isTTY: false, write: t => { saida.push(String(t)); return true; } },
        stderr: tty(t => { erros.push(String(t)); return true; }), sinais: new EventEmitter(),
        lerDados: () => { usados.push('ler'); return { erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }; }, lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        renderizar: () => { usados.push('render'); return { waitUntilExit: async () => {}, unmount() {} }; },
        criarElementoDaApp: () => null
    });
    return { codigo, saida: saida.join(''), erros: erros.join(''), usados };
}

test('lerArgumentos: --help, -h, --version e -v', () => {
    assert.equal(lerArgumentos(['--help']).ajuda, true);
    assert.equal(lerArgumentos(['-h']).ajuda, true);
    assert.equal(lerArgumentos(['--version']).versao, true);
    assert.equal(lerArgumentos(['-v']).versao, true);
    assert.equal(lerArgumentos([]).ajuda, false);
    assert.equal(lerArgumentos([]).versao, false);
});

test('--version escreve a APP_VERSION e sai com 0, sem ler nem desenhar', async () => {
    for (const argv of [['--version'], ['-v']]) {
        const r = await correr(argv);
        assert.equal(r.codigo, 0);
        assert.equal(r.saida.trim(), APP_VERSION);
        assert.deepEqual(r.usados, []);
    }
});

test('--help lista todas as opções e as teclas, e sai com 0, sem ler nem desenhar', async () => {
    for (const argv of [['--help'], ['-h']]) {
        const r = await correr(argv);
        assert.equal(r.codigo, 0);
        assert.deepEqual(r.usados, []);
        for (const opcao of ['--estado', '--registo', '--modo', '--cores', '--arranque', '--demo', '--texto', '--no-motion', '--help', '--version']) assert.ok(r.saida.includes(opcao), opcao);
        for (const tecla of ['?', 'd', 'e', 'i', 'c', 'Ctrl+C']) assert.match(r.saida, new RegExp(`^\\s+${tecla.replace(/[?+]/, '\\$&')}\\s`, 'm'), `tecla ${tecla}`);
    }
});

test('também com a saída redirecionada (sem terminal interativo)', async () => {
    const v = await correr(['--version'], { interativo: false });
    assert.deepEqual([v.codigo, v.saida.trim()], [0, APP_VERSION]);
    const a = await correr(['--help'], { interativo: false });
    assert.equal(a.codigo, 0);
    assert.match(a.saida, /--demo/);
});

test('o texto da ajuda não tem escapes de cor e a mensagem de argumento desconhecido manda para --help', () => {
    assert.ok(!/\u001B\[/.test(textoDeAjudaDaLinha()));
    assert.match(lerArgumentos(['--nao-existe']).erro, /--help/);
});
