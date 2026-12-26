const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('node:events');

// Princípio 7 (ronda 54): `inscrever.js` e `agendar.js` não escrevem no
// terminal por conta própria. Quem escreve é a camada fina (o bloco
// `require.main === module`), e o resto recebe a saída por injeção.

const SRC = path.join(__dirname, '..', 'src');

/** O código do ficheiro sem o bloco que só corre quando é o programa principal (um módulo que nunca é o principal vai inteiro). */
function semCamadaFina(ficheiro) {
    const fonte = fs.readFileSync(path.join(SRC, ficheiro), 'utf8');
    if (!fonte.includes('require.main')) return fonte;
    const ini = fonte.indexOf('if (require.main === module)');
    const fim = fonte.indexOf('module.exports');
    assert.ok(ini > 0 && fim > ini, `${ficheiro}: bloco require.main não encontrado`);
    return fonte.slice(0, ini) + fonte.slice(fim);
}

for (const ficheiro of ['inscrever.js', 'agendar.js', 'cicloAgendado.js', 'correrInscrever.js']) {
    test(`${ficheiro}: fora do bloco require.main não há nenhum «console»`, () => {
        const resto = semCamadaFina(ficheiro).split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
        assert.doesNotMatch(resto, /\bconsole\b/);
    });
}

/** Troca o console por um registo durante `fn`. */
async function comConsoleVigiado(fn) {
    const chamadas = [];
    const orig = { log: console.log, error: console.error };
    console.log = (...a) => { chamadas.push(['log', a.join(' ')]); };
    console.error = (...a) => { chamadas.push(['error', a.join(' ')]); };
    try { await fn(); } finally { console.log = orig.log; console.error = orig.error; }
    return chamadas;
}

test('esperarAte escreve na saída injetada e nunca no console nem em agendador.log', async () => {
    const { esperarAte } = require('../src/agendar');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'saida-injetada-'));
    const cwd = process.cwd();
    process.chdir(pasta);
    try {
        const linhas = [];
        const alvo = new Date(Date.now() + 200);
        const chamadas = await comConsoleVigiado(() => esperarAte(alvo, 0, { log: (...a) => linhas.push(a.join(' ')) }));
        assert.deepEqual(chamadas, []);
        assert.equal(fs.existsSync(path.join(pasta, 'agendador.log')), false);
        assert.ok(linhas.length >= 1 && /Faltam/.test(linhas[0]), JSON.stringify(linhas));
    } finally {
        process.chdir(cwd);
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('correrInscrever sem `terminal` não escreve no console (só no ficheiro de log)', async () => {
    const { correrInscrever } = require('../src/correrInscrever');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'saida-injetada-'));
    try {
        const ficheiroLog = path.join(pasta, 'log.txt');
        const filho = /** @type {any} */ (new EventEmitter());
        filho.stdout = new EventEmitter(); filho.stdout.setEncoding = () => {};
        filho.stderr = new EventEmitter(); filho.stderr.setEncoding = () => {};
        const chamadas = await comConsoleVigiado(async () => {
            const r = correrInscrever({ spawnFn: /** @type {any} */ (() => filho), ficheiroLog });
            filho.stdout.emit('data', 'olá\n');
            filho.stderr.emit('data', 'aviso\n');
            filho.stdout.emit('end'); filho.stderr.emit('end');
            filho.emit('close', 0, null);
            assert.deepEqual(await r, { ok: true });
        });
        assert.deepEqual(chamadas, []);
        assert.equal(fs.readFileSync(ficheiroLog, 'utf8'), 'olá\naviso\n');
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});

test('criarLog escreve no ficheiro e na saída injetada, com data, e em mais nenhum sítio', async () => {
    const { criarLog } = require('../src/agendar');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'saida-injetada-'));
    try {
        const ficheiro = path.join(pasta, 'a.log');
        const saidas = [];
        const chamadas = await comConsoleVigiado(async () => {
            criarLog({ ficheiro, saida: l => saidas.push(l) })('um', 'dois');
        });
        assert.deepEqual(chamadas, []);
        assert.equal(saidas.length, 1);
        assert.match(saidas[0], /^\d{4}-\d{2}-\d{2}T[\d:.]+Z um dois$/);
        assert.equal(fs.readFileSync(ficheiro, 'utf8'), saidas[0] + '\n');
        assert.doesNotThrow(() => criarLog({ ficheiro })('sem saída'));
    } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
});
