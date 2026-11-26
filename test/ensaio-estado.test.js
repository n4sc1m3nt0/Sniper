const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { estadoDaTurmaAlvo, resultadoDaUc } = require('../src/ensaioEstado');

/** Linhas como as da lista real de 2026-11-26: a turma inscrita vem `[desativada] [marcada]`. */
const L = (/** @type {string} */ texto, /** @type {boolean} */ desativada, /** @type {boolean} */ marcada) => ({ texto, desativada, marcada });

test('turma alvo ativa: o ensaio pode mexer-lhe', () => {
    const linhas = [L('TP1 Seg 10:00', false, false), L('TP2 Ter 10:00', false, true)];
    assert.equal(estadoDaTurmaAlvo(linhas, 'TP1'), 'ativa');
});

test('turma alvo desativada e marcada: já inscrito', () => {
    const linhas = [L('TP1 Seg 10:00', true, false), L('TP2 Ter 10:00', true, true)];
    assert.equal(estadoDaTurmaAlvo(linhas, 'TP2'), 'ja-inscrito');
});

test('turma alvo desativada e não marcada: bloqueada, não é «já inscrito»', () => {
    const linhas = [L('TP1 Seg 10:00', true, false), L('TP2 Ter 10:00', true, true)];
    assert.equal(estadoDaTurmaAlvo(linhas, 'TP1'), 'bloqueada');
});

test('turma alvo ausente da tabela', () => {
    assert.equal(estadoDaTurmaAlvo([L('TP1 Seg', false, false)], 'TP9'), 'ausente');
    assert.equal(estadoDaTurmaAlvo([], 'TP1'), 'ausente');
});

test('o código tem de ser isolado (TP1 não é TP10)', () => {
    assert.equal(estadoDaTurmaAlvo([L('TP10 Seg', true, true)], 'TP1'), 'ausente');
});

test('resultado: ativa e voltou bem = OK', () => {
    assert.deepEqual(resultadoDaUc('ativa', true), { estado: 'ok', ok: true, motivo: 'tudo ok' });
});

test('resultado: já inscrito não é falha, mas também não é OK (não foi ensaiada)', () => {
    const r = resultadoDaUc('ja-inscrito', true);
    assert.equal(r.estado, 'ja-inscrito');
    assert.equal(r.ok, false);
    assert.match(r.motivo, /já inscrito/);
});

test('resultado: já inscrito mas falhou a voltar à lista continua a ser falha', () => {
    const r = resultadoDaUc('ja-inscrito', false);
    assert.equal(r.estado, 'falhou');
    assert.match(r.motivo, /voltar à lista/);
});

test('resultado: ausente, bloqueada e falha ao voltar são falhas com motivo próprio', () => {
    assert.match(resultadoDaUc('ausente', true).motivo, /não encontrada/);
    assert.match(resultadoDaUc('bloqueada', true).motivo, /desativada/);
    const r = resultadoDaUc('ativa', false);
    assert.equal(r.estado, 'falhou');
    assert.match(r.motivo, /voltar à lista/);
});

test('o ensaio usa estes módulos e imprime «JÁ INSCRITO» em vez de «FALHOU»', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'testarFluxoSemelhante.js'), 'utf-8');
    assert.match(fonte, /require\('\.\/ensaioEstado'\)/);
    assert.match(fonte, /JÁ INSCRITO/);
});

test('o ensaio sai antes de marcar ou desmarcar qualquer checkbox quando a turma alvo não está ativa', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'testarFluxoSemelhante.js'), 'utf-8');
    const guarda = fonte.indexOf("if (estadoAlvo !== 'ativa') {");
    const saida = fonte.indexOf('return estadoAlvo;', guarda);
    const primeiroToque = fonte.indexOf('cb.check()', guarda);
    assert.ok(guarda > 0, 'falta a guarda');
    assert.ok(saida > guarda && saida < primeiroToque, 'a saída tem de vir antes do primeiro cb.check()');
});
