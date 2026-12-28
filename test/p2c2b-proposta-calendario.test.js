'use strict';
// P2c-2b-1 (D283, D285): a proposta aceita o texto de um `.ics` (`calendarioIcs`): as horas ocupadas dele juntam-se às aulas já inscritas como aulas
// fixas («Indisponível: nome»), como as horas escritas à mão (P2c-1). A janela das datas é a das aulas das turmas. Se o leitor recusar algum evento,
// a proposta recusa-se e diz porquê (uma hora ocupada que se perde faria escolher uma turma em cima do emprego). Os calendários são inventados.
// Ler o ficheiro de `calendarios/` e a chave do config são a P2c-2b-2.
const test = require('node:test');
const assert = require('node:assert/strict');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto } = require('../src/autopiloto');

const min = (dia, hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000; // set/2026: 14 = seg, 15 = ter
const ev = (dia, de, ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (codigo, eventos) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos });
const uc = (codigo, nome, turmas) => ({ codigo, nome, regime: 'S1', inicio: null, fim: null, pagina: true, turmas });
const retrato = (/** @type {any[]} */ ucs) => ({ ucs, datas: {}, avisos: [] });
const ics = (/** @type {string[]} */ ...eventos) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...eventos.flatMap(e => ['BEGIN:VEVENT', ...e.split('|'), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n';
const emprego = 'SUMMARY:Emprego|DTSTART;TZID=Europe/Lisbon:20260914T100000|DTEND;TZID=Europe/Lisbon:20260914T120000|RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=4';
const R = () => retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')])])]);

test('a proposta foge de uma turma que toca numa hora ocupada do .ics', () => {
    const sem = propostaDeTurmas(R());
    assert.equal(sem.escolhas[0].codigo, 'TP1');
    const com = propostaDeTurmas(R(), { calendarioIcs: ics(emprego) });
    assert.equal(com.estado, 'ok');
    assert.equal(com.escolhas[0].codigo, 'TP2');
    assert.deepEqual(com.calendario, { avisos: [], recusados: [] });
});

test('sem saída (todas as turmas tocam o .ics) a proposta é recusada e nomeia o evento do calendário', () => {
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')])])]);
    const p = propostaDeTurmas(r, { calendarioIcs: ics(emprego) });
    assert.equal(p.estado, 'recusada');
    assert.match(p.sobreposicoes[0].b, /Indisponível: Emprego/);
    const texto = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'recusada', lidoEm: '', retrato: null, caminho: null, proposta: p })).join('\n');
    assert.match(texto, /Alfa TP1 × Indisponível: Emprego — seg/);
});

test('eventos do .ics fora das datas das aulas não contam', () => {
    const fora = 'SUMMARY:Ferias|DTSTART;TZID=Europe/Lisbon:20270105T100000|DTEND;TZID=Europe/Lisbon:20270105T120000';
    const p = propostaDeTurmas(R(), { calendarioIcs: ics(fora) });
    assert.equal(p.escolhas[0].codigo, 'TP1');
});

test('o leitor recusa um evento: a proposta recusa-se com a razão, sem escolhas e sem config, mesmo havendo turma livre', () => {
    const mensal = 'SUMMARY:Reuniao|DTSTART;TZID=Europe/Lisbon:20260916T100000|DTEND;TZID=Europe/Lisbon:20260916T110000|RRULE:FREQ=MONTHLY;COUNT=3';
    const p = propostaDeTurmas(R(), { calendarioIcs: ics(mensal) });
    assert.equal(p.estado, 'recusada');
    assert.equal(p.config, null);
    assert.deepEqual(p.escolhas, []);
    assert.equal(p.calendario?.recusados.length, 1);
    assert.match(String(p.calendario?.recusados[0]?.motivo), /MONTHLY/);
    const texto = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'recusada', lidoEm: '', retrato: null, caminho: null, proposta: p })).join('\n');
    assert.match(texto, /Proposta recusada: não foi possível ler todas as horas do calendário/);
    assert.doesNotMatch(texto, /as turmas escolhidas sobrepõem-se/);
    assert.match(texto, /Reuniao.*MONTHLY/);
    assert.match(texto, /Nada foi escrito/);
});

test('sem calendarioIcs nada muda, e as indisponíveis escritas à mão juntam-se às do .ics', () => {
    assert.equal(propostaDeTurmas(R()).calendario, undefined);
    const r = retrato([uc('1', 'Alfa', [turma('TP1', [ev(14, '09:00', '11:00')]), turma('TP2', [ev(15, '09:00', '11:00')]), turma('TP3', [ev(16, '09:00', '11:00')])])]);
    const p = propostaDeTurmas(r, { calendarioIcs: ics(emprego), preferencias: { indisponiveis: [{ dia: 'ter', inicio: '09:00', fim: '11:00' }] } });
    assert.equal(p.escolhas[0].codigo, 'TP3');
});
