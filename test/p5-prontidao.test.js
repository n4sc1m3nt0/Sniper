'use strict';
// P5 (C3.11): a prontidão do dia D. Junta o que as outras ferramentas já medem num semáforo por item, com o que fazer, e num veredicto.
// Pura. O que não foi visto é «por-ver» e nunca conta como verde (regra: incerto não é falha, mas também não é sucesso).
const test = require('node:test');
const assert = require('node:assert/strict');
const { avaliarProntidao } = require('../src/prontidao');

const TUDO_BEM = {
    ambiente: { utilizador: true, password: true },
    host: { ok: true, verificacoes: [{ nome: 'Corrente', ok: true, detalhe: 'ligado à corrente' }] },
    relogio: { sincronizado: true, offsetMs: 120 },
    sessao: { valida: true },
    cadeias: { seguro: true, combinacoes: [], contraInscritas: [], semAulas: [] },
    alertas: [{ canal: 'ntfy', ok: true }],
    proposta: { bate: true },
};
const estados = (r) => Object.fromEntries(r.itens.map(i => [i.id, i.estado]));

test('tudo verde: go', () => {
    const r = avaliarProntidao(TUDO_BEM);
    assert.equal(r.veredicto, 'go');
    assert.ok(r.itens.every(i => i.estado === 'verde'));
    assert.deepEqual(r.itens.map(i => i.id), ['ambiente', 'host', 'relogio', 'sessao', 'cadeias', 'alertas', 'proposta']);
});

test('o que não foi visto é «por-ver» com o que fazer, e o veredicto é incompleto (nunca go)', () => {
    const { sessao, ...resto } = TUDO_BEM;
    const r = avaliarProntidao(resto);
    assert.equal(estados(r).sessao, 'por-ver');
    assert.equal(r.veredicto, 'incompleto');
    assert.ok(/** @type {any} */ (r.itens.find(i => i.id === 'sessao')).fazer.length > 0);
});

test('sem nada: todos por-ver, incompleto', () => {
    const r = avaliarProntidao({});
    assert.ok(r.itens.every(i => i.estado === 'por-ver'));
    assert.equal(r.veredicto, 'incompleto');
});

test('um vermelho dá no-go, mesmo com outros por ver', () => {
    const r = avaliarProntidao({ ambiente: { utilizador: true, password: false } });
    assert.equal(estados(r).ambiente, 'vermelho');
    assert.equal(r.veredicto, 'no-go');
});

test('host: cada verificação em falta vai no detalhe e dá vermelho', () => {
    const r = avaliarProntidao({ ...TUDO_BEM, host: { ok: false, verificacoes: [{ nome: 'Corrente', ok: false, detalhe: 'liga o computador à corrente' }, { nome: 'Rede', ok: true, detalhe: 'x' }] } });
    const i = /** @type {any} */ (r.itens.find(x => x.id === 'host'));
    assert.equal(i.estado, 'vermelho');
    assert.match(i.detalhe, /Corrente/);
    assert.doesNotMatch(i.detalhe, /Rede/);
});

test('relógio: pequeno desvio verde, médio amarelo, grande vermelho, não sincronizado amarelo', () => {
    const com = (relogio) => estados(avaliarProntidao({ ...TUDO_BEM, relogio })).relogio;
    assert.equal(com({ sincronizado: true, offsetMs: -900 }), 'verde');
    assert.equal(com({ sincronizado: true, offsetMs: 2500 }), 'amarelo');
    assert.equal(com({ sincronizado: true, offsetMs: -6000 }), 'vermelho');
    assert.equal(com({ sincronizado: false, offsetMs: 0, motivo: 'timeout' }), 'amarelo');
});

test('sessão inválida: vermelho', () => {
    assert.equal(estados(avaliarProntidao({ ...TUDO_BEM, sessao: { valida: false } })).sessao, 'vermelho');
});

test('cadeias: com combinações em risco ou opção sem aulas é vermelho e diz quantas', () => {
    const risco = { seguro: false, combinacoes: [{}, {}], contraInscritas: [{}], semAulas: [] };
    const i = /** @type {any} */ (avaliarProntidao({ ...TUDO_BEM, cadeias: risco }).itens.find(x => x.id === 'cadeias'));
    assert.equal(i.estado, 'vermelho');
    assert.match(i.detalhe, /3/);
    assert.match(i.fazer, /verificar/);
});

test('alertas: nenhum canal testado é amarelo; todos a falhar é vermelho; um a funcionar é verde', () => {
    const com = (alertas) => estados(avaliarProntidao({ ...TUDO_BEM, alertas })).alertas;
    assert.equal(com([]), 'amarelo');
    assert.equal(com([{ canal: 'ntfy', ok: false }, { canal: 'email', ok: false }]), 'vermelho');
    assert.equal(com([{ canal: 'ntfy', ok: false }, { canal: 'email', ok: true }]), 'verde');
});

test('proposta que já não bate com o retrato é vermelho; bate = null é por-ver', () => {
    assert.equal(estados(avaliarProntidao({ ...TUDO_BEM, proposta: { bate: false } })).proposta, 'vermelho');
    assert.equal(estados(avaliarProntidao({ ...TUDO_BEM, proposta: { bate: null } })).proposta, 'por-ver');
});

test('só amarelos (sem vermelhos nem por-ver): go com avisos', () => {
    const r = avaliarProntidao({ ...TUDO_BEM, alertas: [] });
    assert.equal(r.veredicto, 'go');
    assert.equal(r.avisos, 1);
});

test('os detalhes nunca levam segredos: só estados e nomes', () => {
    const r = avaliarProntidao({ ...TUDO_BEM, ambiente: { utilizador: true, password: false } });
    assert.doesNotMatch(JSON.stringify(r), /INFORESTUDANTE_PASS=|senha123/);
});
