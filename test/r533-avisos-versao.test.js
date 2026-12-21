const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../scripts/avisar-versao.js');

// R533 (D462): os avisos por email de versões novas. O lançador, depois de conferir a release, avisa as contas aprovadas com os
// avisos ligados e com acesso ao canal, um email por pessoa, pelo Resend. Aqui o Supabase e o Resend são falsos: nada sai da máquina.

const PESSOAS = [
    { email: 'ana@exemplo.invalid', nome: 'Ana' },
    { email: 'rui@exemplo.invalid', nome: null },
    { email: 'ANA@exemplo.invalid', nome: 'Ana outra vez' }
];
const VERSAO = '2.1.0-beta.533';
const RONDAS = [{ ronda: 533, titulo: 'os avisos por email' }, { ronda: 532, titulo: 'a paleta corre os comandos' }];

/** Um Resend falso: guarda o que lhe pedem e responde como o verdadeiro. @param {(n: number) => number} [estado] */
function resendFalso(estado = () => 200) {
    /** @type {{ corpo: any, chave: string }[]} */
    const pedidos = [];
    let n = 0;
    return {
        pedidos,
        /** @param {any} corpo @param {string} chave */
        enviar: async (corpo, chave) => {
            const s = estado(n++);
            if (s === 200) pedidos.push({ corpo, chave });
            return { status: s, texto: s === 200 ? '{"id":"x"}' : '{"message":"erro"}' };
        }
    };
}

test('533: a consulta escolhe as contas aprovadas com os avisos ligados; o beta só as que têm o canal beta', () => {
    const stable = A.consultaDosDestinatarios('stable');
    assert.match(stable, /estado = 'aprovado'/);
    assert.match(stable, /\bavisos\b/);
    assert.doesNotMatch(stable, /any \(canais\)/);
    const beta = A.consultaDosDestinatarios('beta');
    assert.match(beta, /'beta' = any \(canais\)/);
    assert.match(beta, /estado = 'aprovado'/);
    for (const c of ['nightly', "beta'; drop table perfis; --", '', undefined]) assert.throws(() => A.consultaDosDestinatarios(/** @type {any} */ (c)), /canal/);
});

test('533: o email é só para uma pessoa, diz a versão, o que mudou e como desligar os avisos', () => {
    const e = A.emailDaVersao({ versao: VERSAO, canal: 'beta', rondas: RONDAS, pessoa: PESSOAS[0] });
    assert.deepEqual(e.to, ['ana@exemplo.invalid']);
    assert.match(e.from, /<avisos@mail\.rodrigonascimento\.dev>$/);
    assert.match(e.subject, /2\.1\.0-beta\.533/);
    assert.match(e.text, /^Olá, Ana\./);
    for (const t of ['os avisos por email', 'a paleta corre os comandos', 'sniper atualizar', 'https://rodrigonascimento.dev/releases', 'https://rodrigonascimento.dev/conta']) {
        assert.ok(e.text.includes(t), t);
        assert.ok(e.html.includes(t), `html: ${t}`);
    }
    assert.match(e.headers['List-Unsubscribe'], /^<https:\/\/rodrigonascimento\.dev\/conta[^>]*>$/);
    assert.match(A.emailDaVersao({ versao: '2.2.0', canal: 'stable', rondas: [], pessoa: PESSOAS[1] }).text, /^Olá\./);
});

test('533: o nome e as notas entram no html escapados', () => {
    const e = A.emailDaVersao({ versao: VERSAO, canal: 'beta', rondas: [{ ronda: 1, titulo: '<b>negrito</b> & "aspas"' }], pessoa: { email: 'x@exemplo.invalid', nome: '<script>alert(1)</script>' } });
    assert.ok(!e.html.includes('<script>'));
    assert.ok(!e.html.includes('<b>negrito'));
    assert.ok(e.html.includes('&lt;b&gt;negrito&lt;/b&gt; &amp; &quot;aspas&quot;'));
    assert.ok(!/[\r\n]/.test(e.subject));
});

test('533: avisa cada pessoa uma vez (o email sem diferença de maiúsculas), com uma chave de idempotência por pessoa e versão', async () => {
    const r = resendFalso();
    /** @type {string[]} */
    const linhas = [];
    const res = await A.avisar({ versao: VERSAO, canal: 'beta', rondas: RONDAS, consultar: async () => PESSOAS, enviar: r.enviar, esperar: async () => {}, log: l => linhas.push(l) });
    assert.deepEqual(r.pedidos.map(p => p.corpo.to[0]), ['ana@exemplo.invalid', 'rui@exemplo.invalid']);
    const chaves = r.pedidos.map(p => p.chave);
    assert.equal(new Set(chaves).size, 2);
    assert.ok(chaves.every(c => c.includes(VERSAO) && !c.includes('@')), 'a chave não leva o email');
    assert.deepEqual(res, { destinatarios: 2, enviados: 2, falhados: 0 });
    // Outra corrida da mesma versão dá as mesmas chaves: o Resend não envia duas vezes
    const r2 = resendFalso();
    await A.avisar({ versao: VERSAO, canal: 'beta', rondas: RONDAS, consultar: async () => PESSOAS, enviar: r2.enviar, esperar: async () => {}, log: () => {} });
    assert.deepEqual(r2.pedidos.map(p => p.chave), chaves);
    assert.ok(linhas.every(l => !l.includes('@')), 'o registo nunca mostra um email');
});

test('533: um 429 espera e tenta outra vez; uma falha numa pessoa não impede as outras e conta-se', async () => {
    const r = resendFalso(n => (n === 0 ? 429 : n === 2 ? 422 : 200));
    /** @type {number[]} */
    const esperas = [];
    const res = await A.avisar({ versao: VERSAO, canal: 'stable', rondas: RONDAS, consultar: async () => [...PESSOAS.slice(0, 2), { email: 'zé@exemplo.invalid', nome: 'Zé' }], enviar: r.enviar, esperar: async ms => { esperas.push(ms); }, log: () => {} });
    assert.deepEqual(res, { destinatarios: 3, enviados: 2, falhados: 1 });
    assert.ok(esperas.some(ms => ms >= 1000), 'depois do 429 espera pelo menos um segundo');
});

test('533: no ensaio diz quantos seria e não envia nada', async () => {
    const r = resendFalso();
    /** @type {string[]} */
    const linhas = [];
    const res = await A.avisar({ versao: VERSAO, canal: 'beta', rondas: RONDAS, ensaio: true, consultar: async () => PESSOAS, enviar: r.enviar, esperar: async () => {}, log: l => linhas.push(l) });
    assert.equal(r.pedidos.length, 0);
    assert.deepEqual(res, { destinatarios: 2, enviados: 0, falhados: 0 });
    assert.ok(linhas.some(l => /2 contas/.test(l)));
});

test('533: sem ninguém para avisar, não chama o Resend', async () => {
    const r = resendFalso();
    const res = await A.avisar({ versao: VERSAO, canal: 'beta', rondas: [], consultar: async () => [], enviar: r.enviar, esperar: async () => {}, log: () => {} });
    assert.deepEqual(res, { destinatarios: 0, enviados: 0, falhados: 0 });
    assert.equal(r.pedidos.length, 0);
});

test('533: o lançador liga os avisos a sério só pela linha de comandos, e o --sem-avisos desliga-os', async () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'lancar-r2.js'), 'utf8');
    assert.match(src, /--sem-avisos/);
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8').includes('"avisar-versao": "node scripts/avisar-versao.js"'));
});

test('533: a chave do Resend nunca vem do .env do bot, e o pedido ao Resend leva-a só no cabeçalho', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'avisar-versao.js'), 'utf8');
    assert.ok(!src.includes('INFORESTUDANTE_EMAIL_API_KEY'));
    assert.match(src, /find-generic-password/);
    assert.match(src, /doPortaChaves\('sniper-resend', 'SNIPER_RESEND_API_KEY'/);
    assert.match(src, /authorization: `Bearer \$\{chave\}`/);
});

test('533: espera entre emails, para não passar dos 2 pedidos por segundo do Resend', async () => {
    const r = resendFalso();
    /** @type {number[]} */
    const esperas = [];
    await A.avisar({ versao: VERSAO, canal: 'beta', rondas: RONDAS, consultar: async () => PESSOAS.slice(0, 2), enviar: r.enviar, esperar: async ms => { esperas.push(ms); }, log: () => {} });
    assert.deepEqual(esperas.length, 1);
    assert.ok(esperas[0] >= 500, `esperou ${esperas[0]} ms`);
});
