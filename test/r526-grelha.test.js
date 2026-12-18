'use strict';
// R526 (item 3): a proposta leva as aulas da semana («AULA dia início fim fixa rótulo»), uma por hora semanal (sem repetir as semanas),
// para a CLI desenhar a grelha. As turmas em que o aluno já está inscrito vão marcadas (fixa = 1).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto, siglaDaUC } = require('../src/autopiloto');

const uc = (/** @type {string} */ nome, /** @type {any[]} */ turmas) => ({ slug: nome, nome, tabelas: [{ tipo: 'TP', turmas }] });

test('526: uma linha AULA por hora semanal de cada escolha, com o dia, as horas e a sigla da UC', () => {
    const retrato = montarRetrato(fonteDoUniverso([uc('Análise Matemática II', [{ codigo: 'TP1', prof: 'A', horario: 'Ter 09h-11h' }]), uc('Física', [{ codigo: 'TP3', prof: 'B', horario: 'Qui 14h-16h' }])]));
    const p = propostaDeTurmas(/** @type {any} */ (retrato));
    const aulas = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'ok', proposta: p, retrato, caminho: 'x', lidoEm: '' })).filter(l => l.startsWith('AULA '));
    assert.deepEqual(aulas, ['AULA ter 09:00 11:00 0 AMII TP1', 'AULA qui 14:00 16:00 0 Fís TP3']);
});

test('526: a sigla: as iniciais das palavras com maiúscula e o numeral romano; uma palavra só fica com as 3 primeiras letras', () => {
    assert.equal(siglaDaUC('Análise Matemática II'), 'AMII');
    assert.equal(siglaDaUC('Introdução à Programação e Resolução de Problemas'), 'IPRP');
    assert.equal(siglaDaUC('Física'), 'Fís');
    assert.equal(siglaDaUC('Álgebra Linear e Geometria Analítica'), 'ÁLGA');
});

test('526: uma turma já inscrita vai com fixa = 1', () => {
    const ev = (/** @type {string} */ i, /** @type {string} */ f) => ({ inicio: Date.parse(`${i}Z`) / 60000, fim: Date.parse(`${f}Z`) / 60000, inicioStr: i.replace('T', ' '), fimStr: f.replace('T', ' '), titulo: 'x' });
    const t = { codigo: 'TP2', id: 'TP2', aulas: 1, vagas: 3, estado: 'escolhida', horario: 'seg', docentes: [], eventos: [ev('2027-02-15T09:00', '2027-02-15T11:00'), ev('2027-02-22T09:00', '2027-02-22T11:00')] };
    const retrato = { datas: {}, avisos: [], ucs: [{ codigo: '01000001', nome: 'Estruturas Discretas', regime: '', inicio: null, fim: null, pagina: true, turmas: [t] }] };
    const p = propostaDeTurmas(/** @type {any} */ (retrato));
    const aulas = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'ok', proposta: p, retrato, caminho: 'x', lidoEm: '' })).filter(l => l.startsWith('AULA '));
    assert.deepEqual(aulas, ['AULA seg 09:00 11:00 1 ED TP2']);
});
