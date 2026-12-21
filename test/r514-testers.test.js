const test = require('node:test');
const assert = require('node:assert/strict');

// R514 (D420): `npm run testers`, no Mac do dono, lista, revoga e apaga os beta testers no D1 através do wrangler. Desde a R530 não
// aprova (aprova-se no painel /dev) nem gera chaves: cada computador liga-se à conta. Aqui o wrangler é falso.
const T = require('../scripts/testers.js');
const path = require('node:path');
const { correrComando } = T;

function wranglerFalso(resultados = []) {
    /** @type {string[]} */
    const sql = [];
    const correr = (/** @type {string} */ cmd, /** @type {string[]} */ args) => {
        assert.equal(cmd, 'npx');
        const i = args.indexOf('--command');
        sql.push(args[i + 1]);
        assert.ok(args.includes('--remote'), 'mexe no D1 do site, não numa cópia local');
        return { status: 0, stdout: JSON.stringify([{ results: resultados.shift() || [] }]), stderr: '' };
    };
    return { sql, correr };
}

// R530 (o dono: «Avança com tudo»): aprovar faz-se só no painel /dev do site; a chave copiada à mão e o email com ela acabaram.
test('530: aprovar já não existe aqui: diz que se aprova no /dev, sem mexer no D1', async () => {
    const w = wranglerFalso([[{ email: 'a@exemplo.invalid', estado: 'pendente' }], []]);
    await assert.rejects(T.correrComando(['aprovar', 'a@exemplo.invalid'], { correr: w.correr, log: () => {} }), /rodrigonascimento\.dev\/dev/);
    assert.deepEqual(w.sql, []);
});

test('530: o npm run testers nunca abre nada no Mac (nem rascunhos de email)', () => {
    const fonte = require('node:fs').readFileSync(path.join(__dirname, '..', 'scripts', 'testers.js'), 'utf8');
    assert.doesNotMatch(fonte, /mailto:|spawnSync\('open'|abrirDeVerdade/);
});

test('514: revogar tira a chave e o acesso e desliga os computadores (R530); apagar apaga a linha e os computadores', async () => {
    const w = wranglerFalso();
    await T.correrComando(['revogar', 'a@exemplo.invalid'], { correr: w.correr, log: () => {} });
    assert.match(w.sql[0], /^UPDATE testers SET estado = 'revogado', chave_sha256 = NULL WHERE email = 'a@exemplo\.invalid'; DELETE FROM dispositivos WHERE email = 'a@exemplo\.invalid'$/);
    await T.correrComando(['apagar', 'a@exemplo.invalid'], { correr: w.correr, log: () => {} });
    assert.match(w.sql[1], /^DELETE FROM testers WHERE email = 'a@exemplo\.invalid'; DELETE FROM dispositivos WHERE email = 'a@exemplo\.invalid'$/);
});

test('514: um email com aspas ou fora do formato é recusado antes do SQL', async () => {
    const w = wranglerFalso();
    for (const email of ["a'; DROP TABLE testers; --@x.pt", 'sem-arroba', '']) {
        await assert.rejects(T.correrComando(['revogar', email], { correr: w.correr, log: () => {} }), /email/);
    }
    assert.deepEqual(w.sql, []);
});

test('514: listar mostra os computadores ligados (R530) e as chaves antigas, nunca os sha256', async () => {
    const w = wranglerFalso([
        [{ email: 'a@exemplo.invalid', nome: 'MacBook', canais: 'beta', criado: '2026-12-21T10:00:00Z', usado: null }],
        [{ email: 'b@exemplo.invalid', sistema: 'mac', estado: 'aprovado', canais: 'beta', criado: '2026-12-16T22:00:00Z' }]
    ]);
    const saida = [];
    await T.correrComando(['listar'], { correr: w.correr, log: t => saida.push(t) });
    for (const s of w.sql) assert.doesNotMatch(s.split(' FROM ')[0], /sha256/, 'nunca lê os sha256');
    assert.match(saida.join('\n'), /a@exemplo\.invalid\s+MacBook\s+beta/);
    assert.match(saida.join('\n'), /b@exemplo\.invalid\s+mac\s+aprovado\s+beta/);
});

test('514: o package.json tem `npm run testers`', () => {
    assert.equal(JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'package.json'), 'utf8')).scripts.testers, 'node scripts/testers.js');
});

test('515: diagnostico <código> traz o ficheiro do bucket privado para diagnosticos/, e só aceita um código', async () => {
    const os = require('node:os');
    const raiz = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'sniper-r515t-'));
    /** @type {string[][]} */
    const chamadas = [];
    const log = [];
    await correrComando(['diagnostico', 'abcd2345'], { raiz, log: t => log.push(t), correr: (cmd, args) => { chamadas.push([cmd, ...args]); return { status: 0, stdout: '', stderr: '' }; } });
    assert.deepEqual(chamadas, [['npx', '--yes', 'wrangler@4', 'r2', 'object', 'get', 'sniper-diagnosticos/abcd2345.json', '--file', path.join(raiz, 'diagnosticos', 'abcd2345.json'), '--remote']]);
    for (const mau of ['../../x', 'ABCD2345', 'abcd234', 'abcd2345; rm', undefined]) {
        await assert.rejects(correrComando(['diagnostico', /** @type {any} */ (mau)], { raiz, log: () => {}, correr: () => { throw new Error('não devia'); } }), /código/);
    }
});

test('515: a pasta diagnosticos/ não vai para o git', () => {
    assert.match(require('node:fs').readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8'), /^\/?diagnosticos\/$/m);
});
