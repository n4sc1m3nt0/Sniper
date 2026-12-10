import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// C5.5d (AC-U1 parte 2, R387; D374 aceite na R370, revoga em parte a D96): o ecrã desenha-se também em 256 cores, em 16 cores e sem cor,
// com os símbolos que já existem (▌ ❯ ✓ ▲ ✗ ◇ ○); os 24 bits continuam o aspeto principal. Só o `TERM=dumb` (e `--texto`) ficam no texto simples da C5.5c.
// O chalk do Ink arredonda as cores hex à profundidade que o `principal.js` fixa em FORCE_COLOR; prova-se num processo à parte, onde o chalk carrega com cada valor.
process.env.FORCE_COLOR = '3';
const { executar } = await import('../src/entrada.js');

const tty = (escrever = () => true) => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: escrever, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function correr({ argv = [], env }) {
    const erros = [];
    const desenhou = [];
    const codigo = await executar({
        argv, env, stdin: tty(), stdout: tty(), stderr: tty(t => { erros.push(String(t)); return true; }), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        renderizar: () => { desenhou.push('render'); return { waitUntilExit: async () => {}, unmount() {} }; },
        criarElementoDaApp: () => { desenhou.push('app'); return null; },
        agora: () => new Date(2026, 11, 10, 9, 41, 7)
    });
    return { codigo, erros: erros.join(''), desenhou };
}

test('256 cores (tmux sem COLORTERM) e 16 cores desenham o ecrã, sem nota e a sair com 0', async () => {
    for (const env of [{ TERM: 'xterm-256color' }, { TERM: 'xterm' }, { TERM: 'screen' }]) {
        const r = await correr({ env });
        assert.deepEqual(r.desenhou, ['app', 'render'], JSON.stringify(env));
        assert.equal(r.erros, '', JSON.stringify(env));
        assert.equal(r.codigo, 0);
    }
});

test('NO_COLOR e `--cores 0` desenham o ecrã sem cor; `--cores 256` e `--cores 16` também', async () => {
    for (const [env, argv] of [[{ TERM: 'xterm-256color', NO_COLOR: '1' }, []], [{ TERM: 'xterm-256color' }, ['--cores', '0']], [{ TERM: 'xterm' }, ['--cores', '256']], [{ TERM: 'xterm' }, ['--cores', '16']]]) {
        const r = await correr({ env, argv });
        assert.deepEqual(r.desenhou, ['app', 'render'], JSON.stringify({ env, argv }));
        assert.equal(r.erros, '');
    }
});

test('só `TERM=dumb` e `--texto` ficam no texto simples, a sair com 0 e sem nota de erro', async () => {
    for (const [env, argv] of [[{ TERM: 'dumb', COLORTERM: 'truecolor' }, []], [{ TERM: 'xterm-256color', COLORTERM: 'truecolor' }, ['--texto']], [{ TERM: 'xterm' }, ['--texto']]]) {
        const r = await correr({ env, argv });
        assert.deepEqual(r.desenhou, [], JSON.stringify({ env, argv }));
        assert.equal(r.codigo, 0);
        assert.equal(r.erros, '');
    }
});

const APP = new URL('../src/app.js', import.meta.url).href;
const DIR_DOS_NODE_MODULES = fileURLToPath(new URL('..', import.meta.url));
function quadroCom(forcarCor) {
    const programa = `import { createElement as h } from 'react'; import { render } from 'ink-testing-library'; const { App } = await import(${JSON.stringify(APP)});`
        + ' const a = render(h(App, { semMovimento: true })); await new Promise(r => setTimeout(r, 80)); process.stdout.write(a.lastFrame()); a.unmount();';
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', programa], { cwd: DIR_DOS_NODE_MODULES, env: { PATH: process.env.PATH, FORCE_COLOR: forcarCor }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
}

test('o ecrã pinta-se na profundidade pedida: 24 bits, 256 cores, 16 cores e nenhuma', () => {
    const b24 = quadroCom('3');
    assert.match(b24, /\u001B\[38;2;\d+;\d+;\d+m/);
    const c256 = quadroCom('2');
    assert.match(c256, /\u001B\[38;5;\d+m/);
    assert.doesNotMatch(c256, /\u001B\[[34]8;2;/);
    const c16 = quadroCom('1');
    assert.match(c16, /\u001B\[(3|9)\dm/);
    assert.doesNotMatch(c16, /\u001B\[[34]8;[25];/);
    const zero = quadroCom('0');
    assert.doesNotMatch(zero, /\u001B\[/);
});

test('sem cor o ecrã continua a dizer o que está selecionado e o estado de cada alvo, só com símbolos', () => {
    const zero = quadroCom('0').normalize('NFC');
    assert.match(zero, /▌/, 'o marcador da linha selecionada');
    assert.match(zero, /[✓▲✗◇○]/, 'os símbolos de estado');
});
