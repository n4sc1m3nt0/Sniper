'use strict';
// P2e-2b (D300): preferenciasHorario.docentes { preferidos, evitar }. Custo por turma (não depende das outras escolhas): `docenteEvitar` (6) se a turma
// tem algum docente a evitar; `docentePreferido` (2) se há preferidos, a turma tem docentes conhecidos e nenhum é preferido. Nome inteiro, sem maiúsculas
// nem acentos. Os motivos nunca levam o nome (D299). A pesquisa com poda dá a mesma saída que a exaustiva.
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizarNome, validarDocentes } = require('../src/custosDoDia');
const { otimizarOpcoes, otimizarOpcoesExaustivo } = require('../src/otimizador');
const { validarConfig } = require('../src/config');

const texto = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' ');
const ev = (dia) => {
    const inicio = Date.UTC(2027, 1, dia, 9) / 60000, fim = Date.UTC(2027, 1, dia, 10) / 60000;
    return { inicio, fim, inicioStr: texto(inicio), fimStr: texto(fim), titulo: 'UC (TP1)' };
};
const curso = [{ nome: 'A', opcoes: [
    { codigo: 'T1', eventos: [ev(15)], docentes: ['Maria Antónia Silva'] },
    { codigo: 'T2', eventos: [ev(16)], docentes: ['João Pereira'] },
    { codigo: 'T3', eventos: [ev(17)], docentes: [] }
] }];

test('normalizarNome tira maiúsculas, acentos e espaços a mais', () => {
    assert.equal(normalizarNome('  María  ANTÓNIA   Silva '), 'maria antonia silva');
});

test('validarDocentes: só listas de nomes não vazios', () => {
    assert.deepEqual(validarDocentes(undefined), []);
    assert.deepEqual(validarDocentes({ preferidos: ['Ana Reis'], evitar: [] }), []);
    assert.equal(validarDocentes('x').length, 1);
    assert.equal(validarDocentes({ preferidos: 'Ana' }).length, 1);
    assert.equal(validarDocentes({ evitar: [''] }).length, 1);
    assert.equal(validarDocentes({ evitar: [3] }).length, 1);
});

test('evitar: a turma com o docente a evitar perde, mesmo sendo a 1.ª opção', () => {
    const r = otimizarOpcoes(curso, [], { docentes: { evitar: ['maria antonia SILVA'] } });
    assert.equal(r.opcoes[0].codigo, 'T2');
    const evitada = otimizarOpcoesExaustivo([{ nome: 'A', opcoes: [curso[0].opcoes[0]] }], [], { docentes: { evitar: ['Maria Antónia Silva'] } });
    assert.equal(evitada.pontuacao, 6);
    assert.ok(evitada.opcoes[0].motivos.includes('docente a evitar'));
});

test('preferidos: sem nenhum preferido a turma pesa 2; sem docentes conhecidos não pesa', () => {
    const r = otimizarOpcoes(curso, [], { docentes: { preferidos: ['João Pereira'] } });
    assert.equal(r.opcoes[0].codigo, 'T2');
    assert.equal(r.pontuacao, 1, 'T2: 1.ª opção 0 + índice 1, sem custo de docente');
    const t3 = otimizarOpcoesExaustivo([{ nome: 'A', opcoes: [curso[0].opcoes[2]] }], [], { docentes: { preferidos: ['João Pereira'] } });
    assert.equal(t3.pontuacao, 0);
    const t1 = otimizarOpcoesExaustivo([{ nome: 'A', opcoes: [curso[0].opcoes[0]] }], [], { docentes: { preferidos: ['João Pereira'] } });
    assert.equal(t1.pontuacao, 2);
});

test('os pesos são configuráveis e inválidos lançam', () => {
    const r = otimizarOpcoesExaustivo([{ nome: 'A', opcoes: [curso[0].opcoes[0]] }], [], { docentes: { evitar: ['Maria Antónia Silva'] }, pesos: { docenteEvitar: 9 } });
    assert.equal(r.pontuacao, 9);
    assert.throws(() => otimizarOpcoes(curso, [], { pesos: { docenteEvitar: -1 } }), /docenteEvitar/);
    assert.throws(() => otimizarOpcoes(curso, [], { docentes: { evitar: [''] } }), /docentes/);
});

test('os motivos nunca levam o nome do docente', () => {
    const r = otimizarOpcoes(curso, [], { docentes: { evitar: ['Maria Antónia Silva'], preferidos: ['João Pereira'] } });
    assert.ok(!JSON.stringify(r).toLowerCase().includes('maria'));
    assert.ok(!JSON.stringify(r).toLowerCase().includes('joão'));
});

test('a pesquisa com poda dá a mesma saída que a exaustiva', () => {
    const cursos = [curso[0], { nome: 'B', opcoes: [
        { codigo: 'T1', eventos: [ev(15)], docentes: ['Rui Costa'] },
        { codigo: 'T2', eventos: [ev(16)], docentes: ['João Pereira'] }
    ] }];
    for (const docentes of [{ evitar: ['Rui Costa'] }, { preferidos: ['João Pereira'], evitar: ['Maria Antónia Silva'] }]) {
        assert.deepEqual(otimizarOpcoes(cursos, [], { docentes }), otimizarOpcoesExaustivo(cursos, [], { docentes }));
    }
});

test('o config aceita docentes e recusa o que não é lista', () => {
    const base = { unidadesCurriculares: [{ nome: 'X', opcoes: ['T1'] }] };
    assert.doesNotThrow(() => validarConfig({ ...base, preferenciasHorario: { docentes: { evitar: ['Ana'] } } }));
    assert.throws(() => validarConfig({ ...base, preferenciasHorario: { docentes: { evitar: 'Ana' } } }), /docentes/);
});

test('a proposta leva os docentes da turma ao planeador e os motivos não levam o nome', () => {
    const { propostaDeTurmas } = require('../src/proposta');
    const min = (dia, h) => Date.UTC(2026, 8, dia, h) / 60000;
    const aula = (dia) => ({ inicio: min(dia, 9), fim: min(dia, 10), inicioStr: `2026-09-${dia} 09:00`, fimStr: `2026-09-${dia} 10:00`, titulo: 'X' });
    const turma = (codigo, dia, docentes) => ({ codigo, id: codigo, aulas: 1, vagas: 5, estado: 'livre', horario: 'h', eventos: [aula(dia)], docentes });
    const retrato = /** @type {any} */ ({ ucs: [{ codigo: '01000010', nome: 'UC', regime: 'S1', inicio: null, fim: null, pagina: true, turmas: [turma('TP1', 14, ['Ana Teste']), turma('TP2', 15, ['Rui Prova'])] }], datas: {}, avisos: [] });
    const sem = propostaDeTurmas(retrato, {});
    assert.equal(sem.escolhas[0].codigo, 'TP1');
    const com = propostaDeTurmas(retrato, { preferencias: { docentes: { evitar: ['ana teste'] } } });
    assert.equal(com.escolhas[0].codigo, 'TP2');
    assert.ok(!/ana|rui/i.test(JSON.stringify(com.escolhas)), 'nenhum nome na proposta');
});
