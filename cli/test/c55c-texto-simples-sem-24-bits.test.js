import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

// C5.5c (AC-U1 parte 1, AC-U12, R378; a D96 não muda): sem 24 bits, ou com NO_COLOR, a CLI já não recusa com o código 1: escreve o resumo em texto
// simples (sem escapes de cor) e sai com 0. `--texto` pede o mesmo dentro de um terminal que faz 24 bits. Nada se desenha.
process.env.FORCE_COLOR = '3';
const { executar, lerArgumentos } = await import('../src/entrada.js');

const ENV_24 = { TERM: 'xterm-256color', COLORTERM: 'truecolor' };
const tty = (escrever = () => true) => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: escrever, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });

async function correr({ argv = [], env }) {
    const saida = [];
    const erros = [];
    const desenhou = [];
    const codigo = await executar({
        argv, env, stdin: tty(), stdout: tty(t => { saida.push(String(t)); return true; }), stderr: tty(t => { erros.push(String(t)); return true; }), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        renderizar: () => { desenhou.push('render'); return { waitUntilExit: async () => {}, unmount() {} }; },
        criarElementoDaApp: () => { desenhou.push('app'); return null; },
        agora: () => new Date(2026, 11, 10, 9, 41, 7)
    });
    return { codigo, saida: saida.join(''), erros: erros.join(''), desenhou };
}
const temEscapes = t => /\u001B\[/.test(t);

test('sem 24 bits: resumo em texto simples no stdout, sem cor, sem desenhar, e sai com 0', async () => {
    const r = await correr({ env: { TERM: 'xterm-256color' } });
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.desenhou, []);
    assert.ok(r.saida.trim().length > 0, 'escreveu o resumo');
    assert.ok(!temEscapes(r.saida), 'sem escapes de cor');
});

test('com NO_COLOR, mesmo num terminal de 24 bits: texto simples e sai com 0', async () => {
    const r = await correr({ env: { ...ENV_24, NO_COLOR: '1' } });
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.desenhou, []);
    assert.ok(r.saida.trim().length > 0 && !temEscapes(r.saida));
});

test('uma nota curta no stderr diz porquê e como ter o ecrã completo; não é um erro', async () => {
    const r = await correr({ env: { TERM: 'xterm-256color' } });
    assert.match(r.erros, /texto simples/);
    assert.match(r.erros, /--cores 24/);
});

test('`--texto` num terminal de 24 bits: texto simples, sem desenhar, sai com 0', async () => {
    assert.equal(lerArgumentos(['--texto']).texto, true);
    assert.equal(lerArgumentos([]).texto, false);
    const r = await correr({ argv: ['--texto'], env: ENV_24 });
    assert.equal(r.codigo, 0);
    assert.deepEqual(r.desenhou, []);
    assert.ok(r.saida.trim().length > 0 && !temEscapes(r.saida));
});

test('com 24 bits e sem `--texto` desenha o ecrã como antes; `--cores 24` também', async () => {
    assert.deepEqual((await correr({ env: ENV_24 })).desenhou, ['app', 'render']);
    assert.deepEqual((await correr({ argv: ['--cores', '24'], env: { TERM: 'xterm-256color' } })).desenhou, ['app', 'render']);
});
