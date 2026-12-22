'use strict';
// R538: o painel do dono dizia o mesmo fosse qual fosse a razão de não abrir, e um segundo fator deixado a meio não se conseguia recomeçar.
// E o que o `atualizar.js` ganhou para o sniper se atualizar sozinho: um Ctrl+C a meio, ou uma pasta a meio esquecida, não o prendem.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { obraEsquecida } = require('../scripts/atualizar.js');
const RAIZ = path.join(__dirname, '..');
const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('538: o painel só abre ao dono com o segundo fator, e diz o que falta em cada caso', async () => {
    const { motivoDaRecusa } = await import('../site/acesso-dono.mjs');
    const dono = { sessao: true, admin: true };
    assert.equal(motivoDaRecusa({ ...dono, nivel: 'aal2', seguinte: 'aal2' }), null);
    assert.match(motivoDaRecusa({ sessao: false, admin: false })?.texto ?? '', /Entra primeiro/);
    assert.match(motivoDaRecusa({ sessao: true, admin: false, nivel: 'aal2' })?.texto ?? '', /não é a do dono/);
    assert.match(motivoDaRecusa({ ...dono, nivel: 'aal1', seguinte: 'aal2' })?.texto ?? '', /código/);
    const semFator = motivoDaRecusa({ ...dono, nivel: 'aal1', seguinte: 'aal1' });
    assert.match(semFator?.texto ?? '', /ainda não o tem ativo/);
    assert.equal(semFator?.href, '/conta#seguranca');
    assert.ok(motivoDaRecusa(dono), 'sem se saber o nível, não abre');
});

test('538: o painel pede uma sessão fresca antes de dizer que a conta não é do dono (o papel vem no token)', () => {
    const dev = ler('site/src/scripts/dev.ts');
    assert.match(dev, /refreshSession\(\)/);
    assert.match(dev, /motivoDaRecusa\(/);
});

test('538: ativar o segundo fator apaga primeiro o que ficou por confirmar, e nunca um já ativo', () => {
    const conta = ler('site/src/scripts/conta.ts');
    const ativar = conta.slice(conta.indexOf("$<HTMLButtonElement>('[data-fator-ativar]').addEventListener"), conta.indexOf('mfa.enroll('));
    assert.match(ativar, /status === 'unverified'/);
    assert.match(ativar, /mfa\.unenroll\(/);
});

test('538: uma pasta a meio só é lixo depois de uma hora sem mexer: antes pode ser outra atualização a correr', t => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r538-'));
    t.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
    const agora = Date.now();
    assert.equal(obraEsquecida(pasta, agora), false);
    fs.utimesSync(pasta, new Date(agora - 2 * 3600_000), new Date(agora - 2 * 3600_000));
    assert.equal(obraEsquecida(pasta, agora), true);
    assert.equal(obraEsquecida(path.join(pasta, 'nao-ha'), agora), false);
    const alvo = path.join(pasta, 'alvo'), atalho = path.join(pasta, 'atalho');
    fs.mkdirSync(alvo);
    fs.symlinkSync(alvo, atalho);
    assert.equal(obraEsquecida(atalho, agora + 9 * 3600_000), false, 'uma ligação simbólica nunca');
});
