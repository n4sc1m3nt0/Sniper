const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// R514 (D420): `npm run testers`, no Mac do dono, aprova, revoga e apaga os beta testers no D1 através do wrangler. A chave nasce aqui,
// mostra-se uma só vez ao dono (para ele a mandar ao tester) e no D1 fica só o sha256. Aqui o wrangler é falso.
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

test('514: aprovar gera uma chave, mostra-a uma vez e guarda só o sha256', async () => {
    const w = wranglerFalso([[{ email: 'a@exemplo.invalid', estado: 'pendente' }], []]);
    /** @type {string[]} */
    const saida = [];
    await T.correrComando(['aprovar', 'a@exemplo.invalid'], { correr: w.correr, log: t => saida.push(t), abrir: () => {} });
    const chave = saida.join('\n').match(/Chave: ([A-Za-z0-9_-]{32,})/)?.[1];
    assert.ok(chave, 'a chave aparece ao dono');
    const update = w.sql.find(s => /^UPDATE/.test(s)) || '';
    assert.ok(update.includes(crypto.createHash('sha256').update(chave).digest('hex')), 'guarda o sha256');
    assert.ok(!w.sql.some(s => s.includes(chave)), 'a chave em claro nunca vai para o D1');
    assert.match(update, /estado = 'aprovado'/);
    assert.match(update, /canais = 'beta'/);
});

test('514: aprovar com --nightly dá os dois canais; duas aprovações dão chaves diferentes', async () => {
    const chaves = [];
    for (let i = 0; i < 2; i++) {
        const w = wranglerFalso([[{ email: 'a@exemplo.invalid', estado: 'pendente' }], []]);
        const saida = [];
        await T.correrComando(['aprovar', 'a@exemplo.invalid', '--nightly'], { correr: w.correr, log: t => saida.push(t), abrir: () => {} });
        chaves.push(saida.join('\n').match(/Chave: (\S+)/)?.[1]);
        assert.match(w.sql.find(s => /^UPDATE/.test(s)) || '', /canais = 'beta,nightly'/);
    }
    assert.notEqual(chaves[0], chaves[1]);
});

test('514: aprovar um email que não se inscreveu recusa, sem mexer em nada', async () => {
    const w = wranglerFalso([[]]);
    await assert.rejects(T.correrComando(['aprovar', 'ninguem@exemplo.invalid'], { correr: w.correr, log: () => {} }), /não se inscreveu/);
    assert.ok(!w.sql.some(s => /^UPDATE|^DELETE/.test(s)));
});

test('514: revogar tira a chave e o acesso; apagar apaga a linha', async () => {
    const w = wranglerFalso();
    await T.correrComando(['revogar', 'a@exemplo.invalid'], { correr: w.correr, log: () => {} });
    assert.match(w.sql[0], /^UPDATE testers SET estado = 'revogado', chave_sha256 = NULL WHERE email = 'a@exemplo\.invalid'/);
    await T.correrComando(['apagar', 'a@exemplo.invalid'], { correr: w.correr, log: () => {} });
    assert.match(w.sql[1], /^DELETE FROM testers WHERE email = 'a@exemplo\.invalid'/);
});

test('514: um email com aspas ou fora do formato é recusado antes do SQL', async () => {
    const w = wranglerFalso();
    for (const email of ["a'; DROP TABLE testers; --@x.pt", 'sem-arroba', '']) {
        await assert.rejects(T.correrComando(['revogar', email], { correr: w.correr, log: () => {} }), /email/);
    }
    assert.deepEqual(w.sql, []);
});

test('514: listar mostra email, estado, canais e data, nunca o sha256', async () => {
    const w = wranglerFalso([[{ email: 'a@exemplo.invalid', sistema: 'mac', estado: 'pendente', canais: 'beta', criado: '2026-12-16T22:00:00Z' }]]);
    const saida = [];
    await T.correrComando(['listar'], { correr: w.correr, log: t => saida.push(t) });
    assert.doesNotMatch(w.sql[0], /chave_sha256/);
    assert.match(saida.join('\n'), /a@exemplo\.invalid\s+mac\s+pendente\s+beta/);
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

// R518 (D428): o onboarding completo. Aprovar dá ao dono o email inteiro, pronto a enviar (assunto, chave, o comando do canal certo e
// o guia dos testers), e abre-o como rascunho no programa de email do Mac, para o dono só carregar em enviar.
test('518: aprovar dá o email inteiro e abre-o como rascunho, com o comando certo para o canal', async () => {
    for (const nightly of [false, true]) {
        const w = wranglerFalso([[{ email: 'a@exemplo.invalid', estado: 'pendente' }], []]);
        /** @type {string[]} */
        const saida = [];
        /** @type {string[]} */
        const abertos = [];
        await T.correrComando(['aprovar', 'a@exemplo.invalid', ...(nightly ? ['--nightly'] : [])], { correr: w.correr, log: t => saida.push(t), abrir: u => abertos.push(u) });
        const texto = saida.join('\n');
        const chave = texto.match(/Chave: (\S+)/)?.[1];
        assert.match(texto, /Assunto: .*beta/i);
        assert.ok(texto.includes(`curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash -s -- --chave ${chave}${nightly ? ' --canal nightly' : ''}\n`) || texto.endsWith(`--chave ${chave}${nightly ? ' --canal nightly' : ''}`), 'o comando completo do canal');
        assert.match(texto, /https:\/\/rodrigonascimento\.dev\/testers\/guia/);
        assert.match(texto, /sniper enviar-diagnostico/);
        assert.equal(abertos.length, 1);
        const u = new URL(abertos[0]);
        assert.equal(u.protocol, 'mailto:');
        assert.equal(decodeURIComponent(u.pathname), 'a@exemplo.invalid');
        assert.ok(decodeURIComponent(u.search).includes(String(chave)), 'o rascunho leva a chave');
    }
});

test('518: com --sem-rascunho, não abre nada', async () => {
    const w = wranglerFalso([[{ email: 'a@exemplo.invalid', estado: 'pendente' }], []]);
    /** @type {string[]} */
    const abertos = [];
    await T.correrComando(['aprovar', 'a@exemplo.invalid', '--sem-rascunho'], { correr: w.correr, log: () => {}, abrir: u => abertos.push(u) });
    assert.deepEqual(abertos, []);
});
