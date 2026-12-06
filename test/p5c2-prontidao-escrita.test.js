'use strict';
// P5c-2 (C3.11, D270, D272, D273): quem mede escreve. O preflight guarda a sessão (com --login) e os alertas testados; o verificar guarda as
// cadeias de recurso. Nada se guarda contra o mock (MOCK_BASE_URL), uma falha ao guardar nunca derruba a ferramenta, e a vista só lê
// medidas com menos de 24 horas (D273).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { medidasDoPreflight, registarMedidasDoPreflight, medidaDasCadeias, registarMedidaDasCadeias, medidasParaEntradas, guardarMedida, LIMITE_IDADE_MS } = require('../src/prontidaoEstado');

const AGORA = new Date('2026-12-06T10:00:00.000Z');
const horasAntes = (/** @type {number} */ h) => new Date(AGORA.getTime() - h * 3600e3).toISOString();
const v = (/** @type {string} */ nome, /** @type {string} */ estado) => ({ nome, estado, detalhe: '' });

test('o preflight só conta como alertas os canais que foram testados (OK ou FALHA)', () => {
    const m = medidasDoPreflight([v('Notificação ntfy', 'OK'), v('Notificação email', 'FALHA')]);
    assert.deepEqual(m.alertas, { canais: [{ canal: 'ntfy', ok: true }, { canal: 'email', ok: false }] });
    assert.deepEqual(medidasDoPreflight([v('Notificação ntfy', 'IGNORADO'), v('Notificação email', 'IGNORADO')]), {}, 'nada testado: nada se guarda');
    assert.deepEqual(medidasDoPreflight([v('Notificação ntfy', 'IGNORADO'), v('Notificação email', 'OK')]).alertas, { canais: [{ canal: 'email', ok: true }] });
});

test('a sessão só se guarda como válida quando o login real correu bem; falha ou ignorado não dizem nada', () => {
    assert.deepEqual(medidasDoPreflight([v('Login real e turmas', 'OK')]).sessao, { valida: true });
    assert.equal('sessao' in medidasDoPreflight([v('Login real e turmas', 'FALHA')]), false);
    assert.equal('sessao' in medidasDoPreflight([v('Login real e turmas', 'IGNORADO')]), false);
});

test('registarMedidasDoPreflight guarda cada medida com a ferramenta de escrita', () => {
    const guardadas = [];
    const chaves = registarMedidasDoPreflight([v('Login real e turmas', 'OK'), v('Notificação ntfy', 'OK')], { env: {}, guardar: (k, d) => guardadas.push([k, d]) });
    assert.deepEqual(chaves.sort(), ['alertas', 'sessao']);
    assert.deepEqual(guardadas.find(g => g[0] === 'sessao')[1], { valida: true });
});

test('contra o mock não se guarda nada (um resultado do mock não é a plataforma)', () => {
    const guardadas = [];
    const chaves = registarMedidasDoPreflight([v('Login real e turmas', 'OK')], { env: { MOCK_BASE_URL: 'http://localhost:3000' }, guardar: (k, d) => guardadas.push(k) });
    assert.deepEqual(chaves, []);
    assert.deepEqual(guardadas, []);
    const g2 = [];
    registarMedidaDasCadeias({ seguro: true, combinacoes: [], contraInscritas: [], semAulas: [] }, { env: { MOCK_BASE_URL: 'x' }, guardar: k => g2.push(k) });
    assert.deepEqual(g2, []);
});

test('uma falha ao guardar não derruba o preflight nem o verificar: avisa e segue', () => {
    const avisos = [];
    const falha = () => { throw new Error('disco cheio'); };
    assert.deepEqual(registarMedidasDoPreflight([v('Login real e turmas', 'OK')], { env: {}, guardar: falha, log: l => avisos.push(l) }), []);
    assert.equal(registarMedidaDasCadeias({ seguro: true, combinacoes: [], contraInscritas: [], semAulas: [] }, { env: {}, guardar: falha, log: l => avisos.push(l) }), false);
    assert.equal(avisos.length, 2);
    assert.match(avisos[0], /disco cheio/);
});

test('as cadeias guardam só as contagens', () => {
    const m = medidaDasCadeias(/** @type {any} */ ({ seguro: false, combinacoes: [{ uc: 'A' }, { uc: 'B' }], contraInscritas: [{}], semAulas: [], extra: 'x' }));
    assert.deepEqual(m, { seguro: false, combinacoes: 2, contraInscritas: 1, semAulas: 0 });
    const guardadas = [];
    assert.equal(registarMedidaDasCadeias({ seguro: true, combinacoes: [], contraInscritas: [], semAulas: [] }, { env: {}, guardar: (k, d) => guardadas.push([k, d]) }), true);
    assert.deepEqual(guardadas, [['cadeias', { seguro: true, combinacoes: 0, contraInscritas: 0, semAulas: 0 }]]);
});

test('uma medida com mais de 24 horas conta como por ver; com menos, entra (D273)', () => {
    assert.equal(LIMITE_IDADE_MS, 24 * 3600e3);
    const m = (/** @type {number} */ h) => ({ sessao: { valida: true, medidoEm: horasAntes(h) }, proposta: { bate: true, medidoEm: horasAntes(h) } });
    assert.deepEqual(Object.keys(medidasParaEntradas(m(23), { agora: AGORA })).sort(), ['proposta', 'sessao']);
    assert.deepEqual(Object.keys(medidasParaEntradas(m(25), { agora: AGORA })), []);
});

test('uma medida «do futuro» (relógio errado) também fica por ver', () => {
    assert.deepEqual(Object.keys(medidasParaEntradas({ sessao: { valida: true, medidoEm: horasAntes(-1) } }, { agora: AGORA })), []);
});

test('de ponta a ponta: o que o preflight guarda, a vista lê', () => {
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sniper-p5c2-'));
    try {
        const caminho = path.join(dir, 'prontidao.estado.json');
        registarMedidasDoPreflight([v('Login real e turmas', 'OK'), v('Notificação ntfy', 'OK')], { env: {}, guardar: (k, d) => guardarMedida(k, d, { caminho, agora: AGORA }) });
        const { lerMedidas } = require('../src/prontidaoEstado');
        const e = medidasParaEntradas(lerMedidas(caminho), { agora: AGORA });
        assert.deepEqual(e.sessao, { valida: true });
        assert.deepEqual(e.alertas, [{ canal: 'ntfy', ok: true }]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('o preflight e o verificar chamam a escrita das medidas', () => {
    const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
    assert.match(ler('preflight.js'), /registarMedidasDoPreflight\(verificacoes/);
    assert.match(ler('verificar.js'), /registarMedidaDasCadeias\(cadeias/);
});
