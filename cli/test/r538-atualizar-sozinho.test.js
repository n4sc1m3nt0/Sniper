import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';

// R538 (o dono: «quero que o sniper verifique se existem novas atualizações e que atualize sozinho»): ao abrir, antes do ecrã, instala a
// versão nova com o mesmo atualizar.js do «sniper atualizar» e abre-a. Nunca impede de abrir a que já cá está.
const { atualizarAoAbrir } = await import('../src/atualizar-sozinho.js');
const { executar } = await import('../src/entrada.js');
const { App } = await import('../src/app.js');

/** @param {import('node:test').TestContext} t */
function mundo(t) {
    const pasta = mkdtempSync(join(tmpdir(), 'sniper-r538-'));
    t.after(() => rmSync(pasta, { recursive: true, force: true }));
    const raiz = join(pasta, 'atual'), nova = join(pasta, 'nova'), temporario = join(pasta, 'tmp');
    for (const p of [raiz, join(nova, 'cli', 'src'), temporario]) mkdirSync(p, { recursive: true });
    writeFileSync(join(nova, 'cli', 'src', 'principal.js'), '');
    const saida = { texto: '', write(x) { this.texto += x; } };
    const corridas = [], sinais = new EventEmitter();
    const correr = (comando, args, op) => { corridas.push({ comando, args, op, ouvintes: sinais.listenerCount('SIGINT') }); writeFileSync(op.env.SNIPER_NOVA_PASTA_EM, nova); return { status: 0 }; };
    const base = { atual: '2.1.0-beta.538', raiz, stdout: saida, env: {}, casa: pasta, sinais, temporario, agora: () => 1000, correr, procurar: async () => '2.1.0-beta.539' };
    return { raiz, nova, temporario, saida, corridas, sinais, base };
}

test('538: com uma versão nova, instala-a pelo atualizar.js desta pasta e devolve a pasta nova', async t => {
    const m = mundo(t);
    /** @type {any} */ let pedido;
    const r = await atualizarAoAbrir({ ...m.base, procurar: async p => { pedido = p; return '2.1.0-beta.539'; } });
    assert.equal(r, m.nova);
    assert.equal(m.corridas.length, 1);
    assert.deepEqual([m.corridas[0].comando, m.corridas[0].args], [process.execPath, [join(m.raiz, 'scripts', 'atualizar.js')]]);
    assert.equal(m.corridas[0].ouvintes, 1, 'o Ctrl+C a meio é da atualização, não fecha o sniper');
    assert.equal(m.sinais.listenerCount('SIGINT'), 0);
    assert.ok(pedido.tempoMs <= 2000, 'sem rede não se espera');
    assert.match(m.saida.texto, /2\.1\.0-beta\.539/);
    assert.deepEqual(readdirSync(m.temporario), []);
});

test('538: sem versão nova não corre nada nem escreve nada', async t => {
    const m = mundo(t);
    assert.equal(await atualizarAoAbrir({ ...m.base, procurar: async () => null }), null);
    assert.equal(m.corridas.length, 0);
    assert.equal(m.saida.texto, '');
});

test('538: numa cópia do git, ou com SNIPER_SEM_ATUALIZAR_SOZINHO=1, nem pergunta', async t => {
    const m = mundo(t);
    let perguntas = 0;
    const procurar = async () => { perguntas++; return '2.1.0-beta.539'; };
    assert.equal(await atualizarAoAbrir({ ...m.base, procurar, env: { SNIPER_SEM_ATUALIZAR_SOZINHO: '1' } }), null);
    mkdirSync(join(m.raiz, '.git'));
    assert.equal(await atualizarAoAbrir({ ...m.base, procurar }), null);
    assert.equal(perguntas, 0);
    assert.equal(m.corridas.length, 0);
});

test('538: se falhar ou for recusada, abre a atual, e a mesma versão só se tenta outra vez uma hora depois', async t => {
    const m = mundo(t);
    let n = 0;
    const falha = () => { n++; return { status: 1 }; };
    assert.equal(await atualizarAoAbrir({ ...m.base, correr: falha }), null);
    assert.match(m.saida.texto, /abro a versão que já tens/);
    assert.equal(await atualizarAoAbrir({ ...m.base, correr: falha, agora: () => 1000 + 3599_000 }), null);
    assert.equal(n, 1, 'dentro da hora não insiste');
    await atualizarAoAbrir({ ...m.base, correr: falha, agora: () => 1000 + 3599_000, procurar: async () => '2.1.0-beta.540' });
    assert.equal(n, 2, 'uma versão mais nova tenta-se logo');
    await atualizarAoAbrir({ ...m.base, correr: falha, agora: () => 1000 + 3 * 3600_000, procurar: async () => '2.1.0-beta.540' });
    assert.equal(n, 3);
});

test('538: um erro inesperado, ou uma pasta nova sem sniper lá dentro, nunca impede de abrir', async t => {
    const m = mundo(t);
    assert.equal(await atualizarAoAbrir({ ...m.base, procurar: async () => { throw new Error('x'); } }), null);
    assert.equal(await atualizarAoAbrir({ ...m.base, correr: () => { throw new Error('x'); } }), null);
    assert.equal(m.sinais.listenerCount('SIGINT'), 0);
    rmSync(join(m.nova, 'cli'), { recursive: true });
    assert.equal(await atualizarAoAbrir(m.base), null);
    assert.ok(existsSync(m.nova));
});

/** @param {any} extra @param {{ tty?: boolean }} [o] */
async function abrir(extra, { tty = true } = {}) {
    const saida = () => Object.assign(new EventEmitter(), { texto: '', isTTY: tty, columns: 100, rows: 30, write(x) { this.texto += x; return true; } });
    const passos = [];
    const codigo = await executar(/** @type {any} */ ({
        argv: [], env: { TERM: 'xterm-256color' }, stdin: Object.assign(new EventEmitter(), { isTTY: tty }), stdout: saida(), stderr: saida(), sinais: new EventEmitter(), versao: '2.1.0-beta.538',
        lerCredenciais: () => ({ utilizador: true, palavraPasse: true }), lerTurmas: () => null, lerTemTurmas: () => null, lerBoasVindasVistas: () => true, fundoDoTerminal: () => null, lerModo: () => null, lerDryRun: () => 'true', lerAutomacao: () => null,
        lerDados: () => ({ resumo: null, registo: [] }), criarElementoDaApp: () => null,
        renderizar: () => { passos.push('ecrã'); return { waitUntilExit: async () => {}, unmount() {} }; },
        atualizarSozinho: async () => { passos.push('atualizar'); return null; }, abrirVersao: (pasta, argv) => { passos.push(['abrir', pasta, argv]); return 7; }, ...extra
    }));
    return { codigo, passos };
}

test('538: o sniper atualiza-se antes de desenhar; com a versão nova instalada abre-a com os mesmos argumentos, sem desenhar esta', async () => {
    assert.deepEqual((await abrir({})).passos, ['atualizar', 'ecrã']);
    const r = await abrir({ argv: ['--no-motion'], atualizarSozinho: async () => '/x/nova' });
    assert.deepEqual(r.passos, [['abrir', '/x/nova', ['--no-motion']]]);
    assert.equal(r.codigo, 7);
});

test('538: fora de um terminal interativo, em --texto, --demo e nos subcomandos, não se atualiza sozinho', async () => {
    assert.ok(!(await abrir({}, { tty: false })).passos.includes('atualizar'));
    for (const argv of [['--texto'], ['--demo'], ['--version'], ['--help']]) assert.ok(!(await abrir({ argv })).passos.includes('atualizar'), argv[0]);
    assert.ok(!(await abrir({ argv: ['atualizar'], correrAtualizar: () => 0 })).passos.includes('atualizar'));
});

test('538: com o ecrã aberto muito tempo, volta a ver se há versão nova e mostra-a no rodapé', async () => {
    let n = 0;
    const a = render(h(App, { versao: '2.1.0-beta.538', intervaloDaVersaoMs: 30, procurarVersaoNova: async () => (++n < 3 ? null : '2.1.0-beta.539') }));
    try {
        for (let i = 0; i < 100 && !a.lastFrame().includes('beta.539'); i++) await new Promise(r => setTimeout(r, 20));
        assert.match(a.lastFrame(), /beta\.539/);
    } finally { a.unmount(); }
    const parado = n;
    await new Promise(r => setTimeout(r, 100));
    assert.ok(n <= parado + 1, 'ao fechar, deixa de perguntar');
});
