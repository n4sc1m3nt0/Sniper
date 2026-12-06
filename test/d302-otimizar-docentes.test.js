'use strict';
// D302 (R304): o `npm run otimizar` real já não ignora `preferenciasHorario.docentes`: `obterEventos` pode trazer os docentes de cada aula (só a pedido,
// para os nomes não irem parar a outros ficheiros) e `docentesDasAulas` junta os de uma turma. Nomes inventados.
const test = require('node:test');
const assert = require('node:assert/strict');
const { obterEventos } = require('../src/horarios');
const { docentesDasAulas, sugerirOpcoes } = require('../src/otimizar');

const bruto = (id, docentes) => ({ id, title: 'T', description: 'Alfa (01000010)', start: `2027-02-15 09:00`, end: `2027-02-15 10:00`, text: `<b>Turma:</b> TP1<br/><b>Docente(s):</b> ${docentes}` });
const pagina = (brutos) => ({ evaluate: async () => brutos });

test('obterEventos: sem pedido não traz docentes; com pedido traz-os por aula', async () => {
    const brutos = [bruto('1', 'Ana Teste e Rui Prova')];
    assert.ok(!('docentes' in (await obterEventos(pagina(brutos)))[0]));
    assert.deepEqual((await obterEventos(pagina(brutos), 24, { comDocentes: true }))[0].docentes, ['Ana Teste', 'Rui Prova']);
});

test('docentesDasAulas: a união das aulas, sem repetidos e por ordem', () => {
    assert.deepEqual(docentesDasAulas([{ docentes: ['Rui Prova', 'Ana Teste'] }, { docentes: ['Ana Teste'] }, {}]), ['Ana Teste', 'Rui Prova']);
    assert.deepEqual(docentesDasAulas([]), []);
});

test('a sugestão usa os docentes das opções', () => {
    const ev = (dia) => { const i = Date.UTC(2027, 1, dia, 9) / 60000; return { inicio: i, fim: i + 60, inicioStr: `2027-02-${dia} 09:00`, fimStr: `2027-02-${dia} 10:00`, titulo: 'x' }; };
    const cursos = [{ nome: 'Alfa', opcoes: [{ codigo: 'TP1', eventos: [ev(15)], docentes: ['Ana Teste'] }, { codigo: 'TP2', eventos: [ev(16)], docentes: ['Rui Prova'] }] }];
    assert.equal(sugerirOpcoes(cursos, [], { docentes: { evitar: ['Ana Teste'] } }).opcoes[0].codigo, 'TP2');
});
