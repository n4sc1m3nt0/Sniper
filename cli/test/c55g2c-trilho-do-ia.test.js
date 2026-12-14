import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas } from './ajudas/abrir-turmas.js';

// C5.5g-2c (AC-U2, R385; D375, D383): o trilho diz de onde se veio. Os ecrãs do controlo manual (Configurações, Turmas, Automação) abertos a partir do aviso do iA
// voltam ao iA com o Esc, por isso o trilho passa por ele («ESTADO › AUTOPILOTO › TURMAS»); abertos do Estado ficam como eram. Tudo com falsos (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { trilhoDoEcra } = await import('../src/trilho.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const GRUPOS = { erro: null, grupos: [{ indice: 0, uc: 'Álgebra', tipo: 'TP', oferta: ['TP1', 'TP2'] }], jaPreenchidas: 0 };

test('trilhoDoEcra com `veioDoIA`: o controlo manual passa pelo AUTOPILOTO, que é para onde o Esc volta', () => {
    for (const [ecra, nome] of [['configuracoes', 'CONFIGURAÇÕES'], ['turmas', 'TURMAS'], ['automacao', 'AUTOMAÇÃO']]) {
        assert.deepEqual(trilhoDoEcra({ ecra, anterior: null, veioDoIA: true }), ['ESTADO', 'AUTOPILOTO', nome], ecra);
    }
    assert.deepEqual(trilhoDoEcra({ ecra: 'credenciais', anterior: 'configuracoes', veioDoIA: true }), ['ESTADO', 'AUTOPILOTO', 'CONFIGURAÇÕES', 'CREDENCIAIS']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'configurar', anterior: null, veioDoIA: true }), ['ESTADO', 'AUTOPILOTO', 'TURMAS', 'CONFIGURAR']);
});

test('trilhoDoEcra sem `veioDoIA` fica como era, e o próprio autopiloto não muda', () => {
    assert.deepEqual(trilhoDoEcra({ ecra: 'turmas', anterior: null }), ['ESTADO', 'TURMAS']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'turmas', anterior: null, veioDoIA: false }), ['ESTADO', 'TURMAS']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'autopiloto', anterior: null, veioDoIA: true }), ['ESTADO', 'AUTOPILOTO']);
    assert.deepEqual(trilhoDoEcra({ ecra: 'ensaio', anterior: null, veioDoIA: true }), ['ESTADO', 'ENSAIO'], 'só o controlo manual do iA passa por ele');
});

function montar() {
    const a = render(h(App, {
        semMovimento: true,
        lancarAutopiloto: () => ({ cancelar() {}, pid: 1 }),
        escreverCredenciais: () => ({}), relerCredenciais: () => COMPLETAS,
        lerTurmas: () => GRUPOS, gravarTurmas: () => {},
        lerAutomacao: () => ({ plano: { ok: true, passos: [] }, estado: null, alvo: null }), executarAutomacao: () => Promise.resolve({})
    }));
    return { a, q: () => semCor(a.lastFrame()).replace(/\s+/g, ' '), premir: async t => { a.stdin.write(t); await esperar(); } };
}

test('na app: de Turmas aberto pelo iA o trilho passa pelo AUTOPILOTO e o Esc volta ao iA; do Estado, Configurações › Turmas abre o iA (beta, decisão 23)', async () => {
    const m = montar();
    try {
        await m.premir(ENTER);
        assert.match(m.q(), /AUTOPILOTO · SITE REAL/);
        await m.premir('t');
        assert.match(m.q(), /ESTADO › AUTOPILOTO › TURMAS/);
        await m.premir(ESC);
        assert.match(m.q(), /AUTOPILOTO · SITE REAL/, 'o Esc volta ao iA, como o trilho diz');
        await m.premir(ESC);
        await abrirTurmas(m.premir); // do Estado, pelas Configurações (R325); desde a beta (decisão 23, U7) a linha Turmas abre o iA
        assert.match(m.q(), /AUTOPILOTO · SITE REAL/, 'um só caminho para as turmas: o iA');
        assert.doesNotMatch(m.q(), /AUTOPILOTO › TURMAS/, 'depois de sair do iA, o controlo manual já não está no trilho');
    } finally { m.a.unmount(); }
});
