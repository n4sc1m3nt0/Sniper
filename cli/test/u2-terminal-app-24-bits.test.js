// R199, U2 (D190, F17 da auditoria da R188): em `TERM_PROGRAM=Apple_Terminal` a CLI arranca em 24 bits sem `--cores 24`.
// O Terminal.app não anuncia `COLORTERM=truecolor`; hoje o primeiro ecrã do dono era um erro. Os outros terminais mantêm o aviso da D181.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { profundidadeDeCor, valorDeForcarCor } from '../src/tema.js';
import { terminalDe24Bits } from '../src/aspeto.js';
import { executar } from '../src/entrada.js';

const TERMINAL_APP = { TERM_PROGRAM: 'Apple_Terminal', TERM: 'xterm-256color' };

test('Terminal.app (TERM_PROGRAM=Apple_Terminal) conta como 24 bits, sem COLORTERM nem --cores', () => {
    assert.equal(profundidadeDeCor({ env: TERMINAL_APP }), 24);
    assert.equal(terminalDe24Bits({ env: TERMINAL_APP }), true);
    assert.equal(valorDeForcarCor(profundidadeDeCor({ env: TERMINAL_APP })), '3', 'o chalk do Ink também pinta a 24 bits (principal.js)');
});

test('o dono continua a mandar: --cores, NO_COLOR e FORCE_COLOR ganham ao Terminal.app', () => {
    assert.equal(profundidadeDeCor({ env: TERMINAL_APP, cores: '256' }), 8);
    assert.equal(profundidadeDeCor({ env: TERMINAL_APP, cores: '0' }), 0);
    assert.equal(profundidadeDeCor({ env: { ...TERMINAL_APP, NO_COLOR: '1' } }), 0);
    assert.equal(profundidadeDeCor({ env: { ...TERMINAL_APP, FORCE_COLOR: '1' } }), 4);
    assert.equal(profundidadeDeCor({ env: { ...TERMINAL_APP, FORCE_COLOR: '2' } }), 8);
});

test('TERM=dumb continua sem cores, mesmo herdando TERM_PROGRAM=Apple_Terminal', () => {
    assert.equal(profundidadeDeCor({ env: { TERM_PROGRAM: 'Apple_Terminal', TERM: 'dumb' } }), 0);
});

test('os outros terminais não mudam: sem COLORTERM continuam a não ser 24 bits', () => {
    for (const TERM_PROGRAM of ['iTerm.app', 'vscode', 'WarpTerminal', 'Apple_Terminal_2', undefined]) {
        const env = { TERM: 'xterm-256color', ...(TERM_PROGRAM ? { TERM_PROGRAM } : {}) };
        assert.equal(terminalDe24Bits({ env }), false, String(TERM_PROGRAM));
        assert.equal(profundidadeDeCor({ env }), 8, String(TERM_PROGRAM));
    }
    assert.equal(terminalDe24Bits({ env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' } }), true);
});

test('a entrada: no Terminal.app arranca o ecrã sem aviso; noutro terminal sem 24 bits escreve texto simples e sai com 0 (D181, C5.5c)', async () => {
    const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
    const correr = async env => {
        const escolhidos = [];
        const erros = [];
        const stderr = tty();
        stderr.write = t => { erros.push(String(t)); return true; };
        const falso = { waitUntilExit: async () => {}, unmount() {} };
        const codigo = await executar({
            argv: [], env, stdin: tty(), stdout: tty(), stderr, sinais: new EventEmitter(),
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
            renderizar: () => falso,
            criarElemento: () => { escolhidos.push('estado'); return null; },
            criarElementoDaApp: () => { escolhidos.push('app'); return null; }
        });
        return { codigo, escolhidos, erros: erros.join('') };
    };
    const app = await correr(TERMINAL_APP);
    assert.equal(app.codigo, 0);
    assert.deepEqual(app.escolhidos, ['app']);
    assert.equal(app.erros, '');
    const outro = await correr({ TERM: 'xterm-256color', TERM_PROGRAM: 'iTerm.app' });
    assert.equal(outro.codigo, 0);
    assert.deepEqual(outro.escolhidos, []);
    assert.match(outro.erros, /24 bits/);
});
