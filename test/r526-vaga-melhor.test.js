'use strict';
// R526 (item 6): depois da abertura, quando já tens turma num tipo, o vigia avisa se abrir vaga numa turma que preferias (mais acima nas tuas
// opções) e cala as vagas em turmas que ficam abaixo da tua. Trocar é contigo: o sniper só avisa, não desmarca nada.
const test = require('node:test');
const assert = require('node:assert/strict');
const { compararRetratos } = require('../src/diferencaDeRetratos');
const { classificarAlteracoes } = require('../src/alertasDoVigia');
const { textoDoAviso } = require('../src/vigiaLeituras');

const turma = (/** @type {string} */ codigo, extra = {}) => ({ codigo, id: `id-${codigo}`, aulas: 2, vagas: 3, estado: 'livre', horario: 'seg 09:00–11:00', eventos: [], ...extra });
const uc = (/** @type {string} */ codigo, /** @type {any[]} */ turmas) => ({ codigo, nome: `UC ${codigo}`, regime: 'S1', inicio: null, fim: null, pagina: true, turmas });
const retrato = (/** @type {any[]} */ ucs) => ({ ucs, datas: {}, avisos: [] });
const config = { unidadesCurriculares: [{ nome: 'UC A', opcoes: ['TP1', 'TP2', 'TP3'] }] };
const classificar = (/** @type {any} */ antes, /** @type {any} */ depois) => classificarAlteracoes({ diferenca: compararRetratos(antes, depois), retrato: depois, retratoAnterior: antes, config });

test('526: com a TP2 tua, abrir vaga na TP1 (preferida) é «vaga numa melhor»; na TP3 (pior) vai só ao registo', () => {
    const antes = retrato([uc('A', [turma('TP1', { vagas: 0 }), turma('TP2', { estado: 'escolhida' }), turma('TP3', { vagas: 0 })])]);
    const depois = retrato([uc('A', [turma('TP1', { vagas: 2 }), turma('TP2', { estado: 'escolhida' }), turma('TP3', { vagas: 4 })])]);
    const r = classificar(antes, depois);
    assert.deepEqual(r.alertas.map(a => `${a.turma} ${a.motivo}`), ['TP1 vaga-numa-melhor']);
    assert.ok(r.registo.some(a => a.tipo === 'vagas' && 'turma' in a && a.turma === 'TP3'));
    assert.equal(textoDoAviso(r.alertas[0]), 'UC A TP1: abriu vaga numa turma que preferias à tua (TP2); trocar é contigo, o sniper não troca sozinho');
});

test('526: sem turma tua, fica como estava (vaga na escolhida e nas alternativas)', () => {
    const antes = retrato([uc('A', [turma('TP1', { vagas: 0 }), turma('TP2', { vagas: 0 })])]);
    const depois = retrato([uc('A', [turma('TP1', { vagas: 2 }), turma('TP2', { vagas: 1 })])]);
    assert.deepEqual(classificar(antes, depois).alertas.map(a => `${a.turma} ${a.motivo}`), ['TP1 vaga-na-escolhida', 'TP2 vaga-numa-alternativa']);
});

test('526: a tua turma fora das opções: qualquer opção com vaga é melhor', () => {
    const antes = retrato([uc('A', [turma('TP1', { vagas: 0 }), turma('TP9', { estado: 'escolhida' })])]);
    const depois = retrato([uc('A', [turma('TP1', { vagas: 1 }), turma('TP9', { estado: 'escolhida' })])]);
    assert.deepEqual(classificar(antes, depois).alertas.map(a => `${a.turma} ${a.motivo}`), ['TP1 vaga-numa-melhor']);
});
