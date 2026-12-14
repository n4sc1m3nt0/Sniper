'use strict';
// D1 (decisão 13 da R440): no iA, a ordem da página deixa de pesar. A proposta usava o peso `ordemOpcoes` (1 por posição) como se a ordem
// da página fosse uma preferência do aluno: a 7.ª turma pagava 6 pontos, mais do que uma aula fora da janela preferida (5), e o TP1
// ganhava ao TP7 sem razão. Agora, na proposta, esse peso é 0 e o motivo «n.ª opção» não aparece. No config do aluno (o `otimizar`),
// a ordem é a dele e continua a pesar.
const test = require('node:test');
const assert = require('node:assert/strict');
const { propostaDeTurmas } = require('../src/proposta');
const { otimizarOpcoes } = require('../src/otimizador');

const min = (/** @type {number} */ dia, /** @type {string} */ hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000;
const ev = (/** @type {number} */ dia, /** @type {string} */ de, /** @type {string} */ ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (/** @type {string} */ codigo, /** @type {any[]} */ eventos) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos });
const uc = (/** @type {string} */ codigo, /** @type {string} */ nome, /** @type {any[]} */ turmas) => ({ codigo, nome, regime: 'S1', inicio: null, fim: null, pagina: true, turmas });

// TP1 a TP6 às 14h (fora da janela da manhã); só a TP7 (a última da página) às 9h, dentro da janela.
const R = { ucs: [uc('1', 'Alfa', ['TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6', 'TP7'].map((c, i) => turma(c, [c === 'TP7' ? ev(14, '09:00', '11:00') : ev(14 + (i % 3), '14:00', '16:00')])))], datas: {}, avisos: [] };
const MANHA = { janelasPreferidas: [{ inicio: '08:00', fim: '12:00' }] };

test('D1: a turma que cumpre a preferência ganha, mesmo sendo a última da página', () => {
    const p = propostaDeTurmas(/** @type {any} */ (R), { preferencias: MANHA });
    assert.equal(p.escolhas[0].codigo, 'TP7');
});

test('D1: nenhum motivo da proposta fala da posição na página', () => {
    const p = propostaDeTurmas(/** @type {any} */ (R), { preferencias: MANHA });
    const motivos = [...p.escolhas.flatMap(e => e.motivos), ...p.escolhas.flatMap(e => e.alternativas.flatMap(a => a.motivos))];
    assert.ok(motivos.length > 0);
    assert.deepEqual(motivos.filter(m => /ª opção/.test(m)), []);
});

test('D1: na proposta o peso da ordem é sempre 0, mesmo que as preferências tragam outro', () => {
    const p = propostaDeTurmas(/** @type {any} */ (R), { preferencias: { ...MANHA, pesos: { ordemOpcoes: 10 } } });
    assert.equal(p.escolhas[0].codigo, 'TP7');
});

test('D1: no config do aluno a ordem é dele e continua a pesar (o otimizador não mudou)', () => {
    const cursos = [{ nome: 'Alfa', opcoes: R.ucs[0].turmas.map(t => ({ codigo: t.codigo, eventos: t.eventos })) }];
    const r = otimizarOpcoes(cursos, [], MANHA);
    assert.equal(r.opcoes[0].codigo, 'TP1', 'TP1 custa 5 (fora da janela); TP7 custa 6 (7.ª opção)');
    assert.ok(r.opcoes[0].motivos.includes('1.ª opção'));
});

test('D1: sem preferências que pesem, a escolha e as alternativas dizem «nenhuma preferência pesou» (e não ficam sem motivo)', () => {
    const { NENHUMA_PREFERENCIA } = require('../src/proposta');
    const p = propostaDeTurmas(/** @type {any} */ (R));
    assert.deepEqual(p.escolhas[0].motivos, [NENHUMA_PREFERENCIA]);
    assert.ok(p.escolhas[0].alternativas.length > 0);
    assert.ok(p.escolhas[0].alternativas.every(a => a.motivos.length === 1 && a.motivos[0] === NENHUMA_PREFERENCIA));
});
