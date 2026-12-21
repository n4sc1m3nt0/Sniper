import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';

// R497 (D413): `sniper atualizar` corre o `scripts/atualizar.js` desta instalação, antes de desenhar o que quer que seja, e sai com o código dele.
const { lerArgumentos, executar } = await import('../src/entrada.js');
const { textoDeAjudaDaLinha } = await import('../src/ajuda-da-linha.js');

const saida = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, escrito: '', write(t) { this.escrito += t; return true; } });

test('R497: «atualizar» é um subcomando; com outras opções ou noutra posição recusa-se', () => {
    assert.equal(lerArgumentos(['atualizar']).atualizar, true);
    assert.equal(lerArgumentos([]).atualizar, false);
    assert.match(lerArgumentos(['atualizar', '--demo']).erro, /atualizar/);
    assert.match(lerArgumentos(['--demo', 'atualizar']).erro, /desconhecido|atualizar/);
});

test('R497: `sniper atualizar` corre o atualizar.js desta pasta, não desenha nada, e devolve o código dele', async () => {
    for (const codigo of [0, 1]) {
        const chamadas = [];
        let desenhou = false;
        const r = await executar({
            argv: ['atualizar'], env: {}, stdin: saida(), stdout: saida(), stderr: saida(), sinais: new EventEmitter(),
            correrAtualizar: () => { chamadas.push('atualizar'); return codigo; },
            renderizar: () => { desenhou = true; return { waitUntilExit: async () => {}, unmount() {} }; }
        });
        assert.equal(r, codigo);
        assert.deepEqual(chamadas, ['atualizar']);
        assert.equal(desenhou, false);
    }
});

test('R497: o --help diz o «sniper atualizar»', () => {
    assert.match(textoDeAjudaDaLinha('darwin'), /atualizar/);
});

test('R497: o package.json tem `npm run atualizar`; desde a R532 (D461) a paleta corre-o, no grupo Conta e versões', async () => {
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    assert.equal(pkg.scripts.atualizar, 'node scripts/atualizar.js');
    const { COMANDOS } = await import('../src/paleta.js');
    assert.equal(COMANDOS.find(c => c.nome === 'atualizar')?.grupo, 'conta');
});

test('R497: por omissão, `sniper atualizar` corre mesmo o scripts/atualizar.js da pasta e devolve o código de saída dele', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { tmpdir } = await import('node:os');
    const raiz = mkdtempSync(join(tmpdir(), 'sniper-r497-raiz-'));
    mkdirSync(join(raiz, 'scripts'));
    writeFileSync(join(raiz, 'scripts', 'atualizar.js'), 'process.exit(3);\n');
    try {
        assert.equal(await executar({ argv: ['atualizar'], raiz, env: {}, stdin: saida(), stdout: saida(), stderr: saida(), sinais: new EventEmitter() }), 3);
    } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('R497: por omissão, a app recebe quem procura no site desta pasta; sem instalar.sh responde «sem versão nova», sem rede', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { tmpdir } = await import('node:os');
    const raiz = mkdtempSync(join(tmpdir(), 'sniper-r497-raiz-'));
    let props = null;
    const tty = () => Object.assign(saida(), { setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {}, write(_t, ...x) { x.find(f => typeof f === 'function')?.(); return true; } });
    try {
        await executar({
            argv: [], raiz, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(), versao: '2.1.0-beta.497',
            lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
            lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ grupos: [] }),
            lerAutomacao: () => ({ plano: { ok: false } }), fundoDoTerminal: () => null,
            renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
            criarElementoDaApp: p => { props = p; return null; }
        });
        assert.equal(await props.procurarVersaoNova(), null);
    } finally { rmSync(raiz, { recursive: true, force: true }); }
});
