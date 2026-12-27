'use strict';
// P3b (C3.11): a proposta só leva para a config as alternativas que não se sobrepõem a nenhuma opção de outra UC.
// Assim nenhuma cadeia de recurso (qualquer opção de A com qualquer opção de B) tem sobreposições.
const test = require('node:test');
const assert = require('node:assert/strict');
const { propostaDeTurmas } = require('../src/proposta');
const { podarCadeias, cadeiasDeRecurso } = require('../src/cadeiasDeRecurso');

const min = (dia, hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000;
const ev = (dia, de, ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (codigo, eventos) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos });
const uc = (codigo, nome, turmas) => ({ codigo, nome, regime: 'S1', inicio: null, fim: null, pagina: true, turmas });
const retrato = ucs => ({ ucs, datas: {}, avisos: [] });

// Alfa: TP1 seg 9-11 (escolhida), TP2 ter 14-16. Beta: TP1 seg 11-13 (escolhida), TP2 ter 15-17.
// Cada alternativa está livre contra a ESCOLHA da outra UC, mas TP2 de Alfa bate com TP2 de Beta.
const CASO = retrato([
    uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '14:00', '16:00')])]),
    uc('2', 'Beta', [turma('TP1', [ev(14, '11:00', '13:00')]), turma('TP2', [ev(15, '15:00', '17:00')])]),
]);

test('alternativas que se sobrepõem entre UCs: a da UC seguinte deixa de ser alternativa segura e vai para o fim (R557)', () => {
    const p = /** @type {any} */ (propostaDeTurmas(CASO));
    assert.equal(p.estado, 'ok');
    assert.deepEqual(p.escolhas.map(e => [e.uc, e.codigo, e.alternativas.map(a => a.codigo)]), [['Alfa', 'TP1', ['TP2']], ['Beta', 'TP1', []]]);
    assert.deepEqual(p.retiradas.map(r => [r.uc, r.codigo, r.com]), [['Beta', 'TP2', 'Alfa TP2']]);
    assert.deepEqual(p.config.unidadesCurriculares, [{ nome: 'Alfa', opcoes: ['TP1', 'TP2'] }, { nome: 'Beta', opcoes: ['TP1', 'TP2'] }]);
    assert.deepEqual(p.config.choques, { 'Alfa|TP2': ['Beta|TP2'] });
});

test('a config da proposta fica sem nenhuma cadeia com sobreposições que o bot não saiba evitar', () => {
    const p = /** @type {any} */ (propostaDeTurmas(CASO));
    const porNome = new Map(CASO.ucs.map(u => [u.nome, u]));
    const dados = p.config.unidadesCurriculares.map((/** @type {any} */ c) => ({ nome: c.nome, opcoes: c.opcoes.map((/** @type {string} */ cod) => ({ codigo: cod, eventos: porNome.get(c.nome).turmas.find(t => t.codigo === cod).eventos })) }));
    assert.equal(cadeiasDeRecurso(dados, [], require('../src/choques').lerChoques(p.config)).seguro, true);
});

test('sem conflitos entre alternativas: nada é retirado', () => {
    const r = retrato([
        uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])]),
        uc('2', 'Beta', [turma('TP1', [ev(14, '11:00', '13:00')]), turma('TP2', [ev(15, '11:00', '13:00')])]),
    ]);
    const p = propostaDeTurmas(r);
    assert.deepEqual(p.retiradas, []);
    assert.deepEqual(p.escolhas.map(e => e.alternativas.length), [1, 1]);
});

test('podarCadeias nunca retira a 1.ª opção e retira a de posição mais tardia', () => {
    const o = (codigo, dia) => ({ codigo, eventos: [ev(dia, '10:00', '12:00')] });
    const r = podarCadeias([
        { nome: 'A', opcoes: [o('TP1', 14), o('TP2', 15), o('TP3', 16)] },
        { nome: 'B', opcoes: [o('TP1', 17), o('TP2', 15), o('TP3', 16)] },
    ]);
    assert.deepEqual(r.grupos.map(g => g.opcoes.map(x => x.codigo)), [['TP1', 'TP2', 'TP3'], ['TP1']]);
    assert.equal(r.retiradas.length, 2);
    assert.equal(cadeiasDeRecurso(r.grupos, []).seguro, true);
});

test('podarCadeias deixa a 1.ª opção mesmo que se sobreponha (isso é recusa da proposta, não poda)', () => {
    const o = (codigo) => ({ codigo, eventos: [ev(14, '10:00', '12:00')] });
    const r = podarCadeias([{ nome: 'A', opcoes: [o('TP1')] }, { nome: 'B', opcoes: [o('TP1'), o('TP2')] }]);
    assert.deepEqual(r.grupos[1].opcoes.map(x => x.codigo), ['TP1']);
});

test('podarCadeias retira a opção de posição mais tardia, mesmo que seja da UC anterior', () => {
    const o = (codigo, dia) => ({ codigo, eventos: [ev(dia, '10:00', '12:00')] });
    const r = podarCadeias([
        { nome: 'A', opcoes: [o('TP1', 14), o('TP2', 20), o('TP3', 15)] },
        { nome: 'B', opcoes: [o('TP1', 17), o('TP2', 15)] },
    ]);
    assert.deepEqual(r.grupos.map(g => g.opcoes.map(x => x.codigo)), [['TP1', 'TP2'], ['TP1', 'TP2']]);
});
