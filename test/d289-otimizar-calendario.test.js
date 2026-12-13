'use strict';
// D289 (R294): o `otimizar` passa a ver o `preferenciasHorario.calendarioIcs`, como o autopiloto: as horas ocupadas do `.ics` entram como aulas fixas;
// um evento que o leitor recusa, ou um calendário que falta, recusa com a razão (nunca se otimiza por cima do emprego do dono). Calendários inventados.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { sugerirOpcoes, main } = require('../src/otimizar');

const ev = (/** @type {string} */ dia, /** @type {number} */ h) => {
    const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
    const d = dia === 'seg' ? 14 : 15;
    const inicio = Date.UTC(2026, 8, d, h) / 60000;
    return { id: 'x', uc: 'alfa', turma: 'TP', titulo: 'Alfa', inicio, fim: inicio + 120, inicioStr: `2026-09-${d} ${pad(h)}:00`, fimStr: `2026-09-${d} ${pad(h + 2)}:00` };
};
const cursos = [{ nome: 'Alfa', opcoes: [{ codigo: 'TP1', eventos: [ev('seg', 9)] }, { codigo: 'TP2', eventos: [ev('ter', 9)] }] }];
const cal = (/** @type {string[]} */ ...eventos) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...eventos.flatMap(e => ['BEGIN:VEVENT', ...e.split('|'), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n';
const SEG = 'SUMMARY:Emprego|DTSTART;TZID=Europe/Lisbon:20260914T090000|DTEND;TZID=Europe/Lisbon:20260914T110000';
const MENSAL = 'SUMMARY:Reuniao|DTSTART;TZID=Europe/Lisbon:20260916T100000|DTEND;TZID=Europe/Lisbon:20260916T110000|RRULE:FREQ=MONTHLY;COUNT=3';

test('sem calendário nada muda; com um evento em cima da TP1 a escolhida passa a ser a TP2', () => {
    assert.equal(sugerirOpcoes(cursos, [], {}).opcoes[0].codigo, 'TP1');
    assert.equal(sugerirOpcoes(cursos, [], {}, undefined).opcoes[0].codigo, 'TP1');
    const com = sugerirOpcoes(cursos, [], {}, cal(SEG));
    assert.equal(com.opcoes[0].codigo, 'TP2');
    assert.equal(com.conflitos, 0);
});

test('um evento que o leitor recusa faz o otimizar recusar, nomeando o evento', () => {
    assert.throws(() => sugerirOpcoes(cursos, [], {}, cal(MENSAL)), /calend[aá]rio.*Reuniao/s);
});

test('main: com calendarioIcs a apontar para um ficheiro que falta recusa antes das credenciais e do browser', async () => {
    const antes = process.cwd();
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d289-'));
    fs.writeFileSync(path.join(d, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }], preferenciasHorario: { calendarioIcs: 'falta.ics' } }));
    const user = process.env.INFORESTUDANTE_USER, pass = process.env.INFORESTUDANTE_PASS;
    delete process.env.INFORESTUDANTE_USER; delete process.env.INFORESTUDANTE_PASS;
    process.chdir(d);
    try {
        await assert.rejects(main(), /calend[aá]rio.*não existe/s);
    } finally {
        process.chdir(antes);
        if (user !== undefined) process.env.INFORESTUDANTE_USER = user;
        if (pass !== undefined) process.env.INFORESTUDANTE_PASS = pass;
    }
});

test('main: lê calendarios/<nome> e passa o texto ao otimizador (a TP1, em cima do emprego, deixa de ser a sugerida)', async () => {
    const antes = process.cwd();
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d289-'));
    fs.mkdirSync(path.join(d, 'calendarios'));
    fs.writeFileSync(path.join(d, 'calendarios', 'agenda.ics'), cal(SEG));
    fs.writeFileSync(path.join(d, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1', 'TP2'] }], preferenciasHorario: { calendarioIcs: 'agenda.ics' } }));
    const user = process.env.INFORESTUDANTE_USER, pass = process.env.INFORESTUDANTE_PASS;
    process.env.INFORESTUDANTE_USER = 'x'; process.env.INFORESTUDANTE_PASS = 'y';
    const log = console.log; console.log = () => {};
    process.chdir(d);
    try {
        const sugestao = await main({ obter: async () => ({ cursos, inscritas: [] }) });
        assert.equal(sugestao.opcoes[0].codigo, 'TP2');
    } finally {
        process.chdir(antes); console.log = log;
        if (user === undefined) delete process.env.INFORESTUDANTE_USER; else process.env.INFORESTUDANTE_USER = user;
        if (pass === undefined) delete process.env.INFORESTUDANTE_PASS; else process.env.INFORESTUDANTE_PASS = pass;
    }
});

// ---- D290 (R295): os avisos do leitor de .ics (eventos que NÃO contam como hora ocupada) aparecem no otimizar ----
const LIVRE = 'SUMMARY:Aniversario|DTSTART;TZID=Europe/Lisbon:20260914T090000|DTEND;TZID=Europe/Lisbon:20260914T110000|TRANSP:TRANSPARENT';
const DIA_INTEIRO = 'SUMMARY:Feriado|DTSTART;VALUE=DATE:20260914|DTEND;VALUE=DATE:20260915';

test('D290: sugerirOpcoes devolve os avisos do leitor (só com calendário); o evento ignorado não muda a escolha', () => {
    assert.equal('calendarioAvisos' in sugerirOpcoes(cursos, [], {}), false);
    const r = sugerirOpcoes(cursos, [], {}, cal(LIVRE, DIA_INTEIRO));
    const avisos = r.calendarioAvisos ?? [];
    assert.equal(avisos.length, 2);
    assert.match(avisos.join('\n'), /Aniversario.*livre/);
    assert.match(avisos.join('\n'), /Feriado.*dia inteiro/);
    assert.equal(r.opcoes[0].codigo, 'TP1');
    assert.deepEqual(sugerirOpcoes(cursos, [], {}, cal(SEG)).calendarioAvisos, []);
});

test('D290: main escreve «AVISO: …» por cada evento que não contou', async () => {
    const antes = process.cwd();
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d290-'));
    fs.mkdirSync(path.join(d, 'calendarios'));
    fs.writeFileSync(path.join(d, 'calendarios', 'agenda.ics'), cal(LIVRE));
    fs.writeFileSync(path.join(d, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1', 'TP2'] }], preferenciasHorario: { calendarioIcs: 'agenda.ics' } }));
    const user = process.env.INFORESTUDANTE_USER, pass = process.env.INFORESTUDANTE_PASS;
    process.env.INFORESTUDANTE_USER = 'x'; process.env.INFORESTUDANTE_PASS = 'y';
    /** @type {string[]} */ const linhas = [];
    const log = console.log; console.log = (/** @type {any[]} */ ...a) => { linhas.push(a.join(' ')); };
    process.chdir(d);
    try {
        await main({ obter: async () => ({ cursos, inscritas: [] }) });
        const avisos = linhas.filter(l => l.startsWith('AVISO: '));
        assert.equal(avisos.length, 1);
        assert.match(avisos[0], /Aniversario.*livre/);
    } finally {
        process.chdir(antes); console.log = log;
        if (user === undefined) delete process.env.INFORESTUDANTE_USER; else process.env.INFORESTUDANTE_USER = user;
        if (pass === undefined) delete process.env.INFORESTUDANTE_PASS; else process.env.INFORESTUDANTE_PASS = pass;
    }
});
