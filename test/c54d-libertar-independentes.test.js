'use strict';
// C5.4d (AN-B5, auditoria da R369): a libertação da sessão e a do lock são independentes: se uma falhar, a outra faz-se na mesma
// (um lock preso por um erro ao libertar a sessão deixava a 2.ª instância de fora até o lock caducar).
const test = require('node:test');
const assert = require('node:assert/strict');
const { libertarSessaoELock } = require('../src/agendar');

const recolher = () => { const linhas = [], erros = []; return { linhas, erros, log: t => linhas.push(t), erro: t => erros.push(t) }; };

test('C5.4d: tudo bem: liberta as duas, pela ordem sessão, lock, e regista o lock libertado', () => {
    const r = recolher(), ordem = [];
    libertarSessaoELock({ libertarSessao: () => ordem.push('sessao'), libertarLock: () => ordem.push('lock'), log: r.log, erro: r.erro });
    assert.deepEqual(ordem, ['sessao', 'lock']);
    assert.deepEqual(r.linhas, ['Lock do agendador libertado.']);
    assert.deepEqual(r.erros, []);
});

test('C5.4d: se a sessão falha ao libertar, o lock liberta-se na mesma e o erro da sessão é dito', () => {
    const r = recolher(); let lock = false;
    libertarSessaoELock({ libertarSessao: () => { throw new Error('sessão presa'); }, libertarLock: () => { lock = true; }, log: r.log, erro: r.erro });
    assert.equal(lock, true, 'o lock tem de se libertar');
    assert.equal(r.erros.length, 1);
    assert.match(r.erros[0], /sessão/);
    assert.match(r.erros[0], /sessão presa/);
    assert.deepEqual(r.linhas, ['Lock do agendador libertado.']);
});

test('C5.4d: se o lock falha, a sessão já foi libertada, o erro do lock é dito e não se afirma «libertado»', () => {
    const r = recolher(); let sessao = false;
    libertarSessaoELock({ libertarSessao: () => { sessao = true; }, libertarLock: () => { throw new Error('lock preso'); }, log: r.log, erro: r.erro });
    assert.equal(sessao, true);
    assert.equal(r.erros.length, 1);
    assert.match(r.erros[0], /lock preso/);
    assert.deepEqual(r.linhas, []);
});

test('C5.4d: se as duas falham, dizem-se as duas e nenhuma exceção sai', () => {
    const r = recolher();
    assert.doesNotThrow(() => libertarSessaoELock({ libertarSessao: () => { throw new Error('a'); }, libertarLock: () => { throw new Error('b'); }, log: r.log, erro: r.erro }));
    assert.equal(r.erros.length, 2);
    assert.deepEqual(r.linhas, []);
});
