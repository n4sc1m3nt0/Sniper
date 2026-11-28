'use strict';
// S3 do plano de vários sistemas (C3.9): as ferramentas (não a guarda) têm de correr em Windows e Linux.
// Aqui verifica-se o que se pode sem um Windows: os caminhos de código por plataforma, com a plataforma injetada.
// O que só um Windows real prova (npm.cmd, Ctrl+C na consola, fins de linha do Git) fica por ver (G-9).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { spawnSync } = require('node:child_process');
const { opcoesDeLancamento, comandoChicla } = require('../src/processos');
const { correrComando } = require('../src/pontosControlo');
const { instalarHandlersShutdown } = require('../src/shutdown');
const { etapas } = require('../scripts/check');

const RAIZ = path.join(__dirname, '..');

test('.gitattributes fixa os fins de linha em LF (o Git do Windows converteria para CRLF e estragava os hashes do Chicla)', () => {
    const texto = fs.readFileSync(path.join(RAIZ, '.gitattributes'), 'utf8');
    assert.match(texto, /^\* text=auto eol=lf$/m);
    assert.match(texto, /^\*\.zip binary$/m);
});

test('no Windows o npm e o npx lançam-se com shell (são .cmd); o resto e os outros sistemas não mudam', () => {
    assert.deepEqual(opcoesDeLancamento('npm', 'win32'), { shell: true });
    assert.deepEqual(opcoesDeLancamento('npx', 'win32'), { shell: true });
    assert.deepEqual(opcoesDeLancamento(process.execPath, 'win32'), {}, 'o node não precisa de shell');
    assert.deepEqual(opcoesDeLancamento('npm', 'darwin'), {});
    assert.deepEqual(opcoesDeLancamento('npm', 'linux'), {});
});

test('correrComando: no macOS as opções ficam exatamente como eram; no Windows leva shell', async () => {
    /** @type {any[]} */
    const vistas = [];
    const falso = (/** @type {string} */ _c, /** @type {string[]} */ _a, /** @type {any} */ opcoes) => {
        vistas.push(opcoes);
        const filho = new EventEmitter();
        setImmediate(() => filho.emit('close', 0));
        return filho;
    };
    await correrComando('npm', ['run', 'x'], /** @type {any} */ (falso), 'darwin');
    await correrComando('npm', ['run', 'x'], /** @type {any} */ (falso), 'win32');
    assert.deepEqual(vistas[0], { stdio: 'inherit' });
    assert.deepEqual(vistas[1], { stdio: 'inherit', shell: true });
});

test('comandoChicla corre o chicla pelo node, sem passar por node_modules/.bin (que no Windows é um .cmd)', () => {
    const { comando, args } = comandoChicla(RAIZ);
    assert.equal(comando, process.execPath);
    assert.ok(path.isAbsolute(args[0]) && args[0].replaceAll('\\', '/').endsWith('chicla/src/cli.mjs'), args[0]);
    assert.ok(fs.existsSync(args[0]));
    const r = spawnSync(comando, [...args, '--help'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /chicla/i);
});

test('check usa o chicla pelo node e mantém as etapas e os argumentos', () => {
    const lista = etapas();
    const ronda = lista.find(e => e.nome === 'Consistência da ronda Chicla');
    const manifesto = lista.find(e => e.nome === 'Manifesto Chicla');
    assert.ok(ronda && manifesto);
    assert.equal(ronda.comando, process.execPath);
    assert.equal(manifesto.comando, process.execPath);
    assert.deepEqual(ronda.args.slice(-2), ['bump-round', '--verify']);
    assert.deepEqual(manifesto.args.slice(-1), ['check-manifest']);
    assert.ok(!ronda.args[0].includes('.bin'));
});

/** @param {string} plataforma */
function ligar(plataforma) {
    const emitter = new EventEmitter();
    const controller = new AbortController();
    /** @type {string[]} */
    const logs = [];
    const shutdown = instalarHandlersShutdown({ controller, log: m => logs.push(m), emitter: /** @type {any} */ (emitter), plataforma: /** @type {any} */ (plataforma) });
    return { emitter, controller, shutdown, logs };
}

test('encerramento: macOS e Linux continuam só com SIGINT e SIGTERM', () => {
    for (const plataforma of ['darwin', 'linux']) {
        const { emitter, shutdown } = ligar(plataforma);
        assert.deepEqual(emitter.eventNames().sort(), ['SIGINT', 'SIGTERM'], plataforma);
        shutdown.remover();
        assert.deepEqual(emitter.eventNames(), []);
    }
});

test('encerramento no Windows: também SIGBREAK (Ctrl+Break) e SIGHUP (fechar a consola); remover tira tudo', () => {
    const { emitter, controller, shutdown } = ligar('win32');
    assert.deepEqual(emitter.eventNames().sort(), ['SIGBREAK', 'SIGHUP', 'SIGINT', 'SIGTERM']);
    emitter.emit('SIGHUP');
    assert.equal(controller.signal.aborted, true);
    assert.equal(shutdown.sinal, 'SIGHUP');
    shutdown.remover();
    assert.deepEqual(emitter.eventNames(), []);
});

test('encerramento no Windows: o Ctrl+Break também pára e o segundo sinal não repete', () => {
    const { emitter, shutdown, logs } = ligar('win32');
    emitter.emit('SIGBREAK');
    emitter.emit('SIGINT');
    assert.equal(shutdown.sinal, 'SIGBREAK');
    assert.equal(logs.length, 1);
});
