const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { eventosInscritosDoFeed, gerarIcs } = require('../src/calendario');

const REAIS = path.join(__dirname, 'fixtures', 'real');
const feeds = fs.readdirSync(REAIS).filter(f => f.endsWith('-feed.json')).sort()
    .map(f => JSON.parse(fs.readFileSync(path.join(REAIS, f), 'utf-8')));
const AGORA = new Date('2026-11-26T22:30:15Z');

/** Evento mínimo no formato do feed. */
const ev = (/** @type {Record<string, unknown>} */ o) => ({
    id: '1', title: 'T1', start: '2027-02-15 09:00', end: '2027-02-15 11:00', className: 'classeHorario2',
    description: 'Análise Matemática II (01000068)',
    text: '<b>Turma:</b> TP1<br/><b>Hora:</b> 09h00 (2h)<br/><b>Edifício/Sala(s):</b> DEI (B1)<br/><b>Docente(s):</b> Docente 25', ...o
});

/** Desdobra as linhas dobradas (RFC 5545 §3.1) e separa por CRLF. */
const linhas = (/** @type {string} */ ics) => ics.replace(/\r\n[ \t]/g, '').split('\r\n');

test('só entram eventos das turmas em que o aluno está inscrito, sem repetidos entre UCs', () => {
    const esperado = new Set();
    for (const f of feeds) for (const e of f) if (/classeHorario2/.test(e.className || '')) esperado.add(`${e.id}|${e.start}`);
    assert.ok(esperado.size > 0);
    const eventos = eventosInscritosDoFeed(feeds.flat());
    assert.equal(eventos.length, esperado.size);
    assert.equal(new Set(eventos.map(e => `${e.id}|${e.inicio}`)).size, eventos.length);
});

test('um evento do feed passa a UC, a turma, a sala e a hora; docentes não entram', () => {
    const [e] = eventosInscritosDoFeed([ev({})]);
    assert.deepEqual({ uc: e.uc, turma: e.turma, sala: e.sala, inicio: e.inicio, fim: e.fim },
        { uc: 'Análise Matemática II', turma: 'TP1', sala: 'DEI (B1)', inicio: '2027-02-15 09:00', fim: '2027-02-15 11:00' });
    assert.ok(!JSON.stringify(e).includes('Docente'));
});

test('eventos não inscritos, sem datas válidas ou repetidos são deixados de fora', () => {
    const lista = [ev({ id: '2', className: '' }), ev({ id: '3', start: 'amanhã' }), ev({ id: '4' }), ev({ id: '4' }), null, 'x'];
    assert.deepEqual(eventosInscritosDoFeed(/** @type {any} */ (lista)).map(e => e.id), ['4']);
});

test('o .ics tem o formato do RFC 5545: CRLF, VCALENDAR, fuso de Lisboa e um VEVENT por aula', () => {
    const eventos = eventosInscritosDoFeed(feeds.flat());
    const ics = gerarIcs(eventos, { agora: AGORA });
    assert.ok(ics.endsWith('\r\n'));
    assert.ok(!/(?<!\r)\n/.test(ics), 'há um \\n sem \\r');
    const l = linhas(ics);
    assert.equal(l[0], 'BEGIN:VCALENDAR');
    assert.equal(l.at(-2), 'END:VCALENDAR');
    assert.ok(l.includes('VERSION:2.0') && l.includes('CALSCALE:GREGORIAN'));
    assert.ok(l.some(x => x.startsWith('PRODID:')));
    assert.equal(l.filter(x => x === 'BEGIN:VEVENT').length, eventos.length);
    assert.equal(l.filter(x => x === 'END:VEVENT').length, eventos.length);
    assert.equal(l.filter(x => x === 'BEGIN:VTIMEZONE').length, 1);
    assert.ok(l.includes('TZID:Europe/Lisbon'));
    assert.ok(l.includes('RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU'));
    assert.ok(l.includes('RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU'));
});

test('cada VEVENT tem UID único, DTSTAMP injetado, início e fim no fuso de Lisboa', () => {
    const eventos = eventosInscritosDoFeed([ev({})]);
    const l = linhas(gerarIcs(eventos, { agora: AGORA }));
    assert.ok(l.includes('DTSTAMP:20261126T223015Z'));
    assert.ok(l.includes('DTSTART;TZID=Europe/Lisbon:20270215T090000'));
    assert.ok(l.includes('DTEND;TZID=Europe/Lisbon:20270215T110000'));
    assert.ok(l.includes('SUMMARY:Análise Matemática II (TP1)'));
    assert.ok(l.includes('LOCATION:DEI (B1)'));
    const grande = linhas(gerarIcs(eventosInscritosDoFeed(feeds.flat()), { agora: AGORA })).filter(x => x.startsWith('UID:'));
    assert.equal(new Set(grande).size, grande.length);
});

test('a saída é estável: mesmos eventos, mesma ordem, mesmo texto (ordenada por início)', () => {
    const eventos = eventosInscritosDoFeed(feeds.flat());
    const a = gerarIcs(eventos, { agora: AGORA });
    const b = gerarIcs([...eventos].reverse(), { agora: AGORA });
    assert.equal(a, b);
    const inicios = linhas(a).filter(x => x.startsWith('DTSTART;')).map(x => x.split(':')[1]);
    assert.deepEqual(inicios, [...inicios].sort());
});

test('as linhas dobram aos 75 octetos sem partir caracteres UTF-8', () => {
    const longo = 'Unidade Curricular com um nome muito comprido e acentuação: ação, coração, órgão, ênfase, çãõ '.repeat(3);
    const ics = gerarIcs(eventosInscritosDoFeed([ev({ description: `${longo} (01000068)` })]), { agora: AGORA });
    for (const bruta of ics.split('\r\n')) assert.ok(Buffer.byteLength(bruta, 'utf-8') <= 75, `linha com ${Buffer.byteLength(bruta, 'utf-8')} octetos`);
    assert.ok(!ics.includes('�'));
    assert.ok(linhas(ics).some(x => x === `SUMMARY:${longo.trimEnd().replace(/,/g, '\\,')} (TP1)`));
});

test('vírgulas, pontos e vírgulas, barras e quebras de linha são escapados no texto', () => {
    const ics = gerarIcs(eventosInscritosDoFeed([ev({
        description: 'Física; Química, Mecânica\\X (01000068)',
        text: '<b>Turma:</b> TP1<br/><b>Edifício/Sala(s):</b> Sala A; B, C<br/>'
    })]), { agora: AGORA });
    const l = linhas(ics);
    assert.ok(l.includes('SUMMARY:Física\\; Química\\, Mecânica\\\\X (TP1)'));
    assert.ok(l.includes('LOCATION:Sala A\\; B\\, C'));
});

test('sem eventos não há calendário: gerarIcs recusa em vez de escrever um ficheiro vazio', () => {
    assert.throws(() => gerarIcs([], { agora: AGORA }), /sem aulas/i);
});

test('o .gitignore ignora os .ics (o horário é pessoal)', () => {
    const gi = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf-8').split(/\r?\n/).map(x => x.trim());
    assert.ok(gi.includes('*.ics'));
});

test('uma aula que acaba antes (ou ao mesmo tempo) de começar é deixada de fora', () => {
    const lista = [ev({ id: '5', end: '2027-02-15 08:00' }), ev({ id: '6', end: '2027-02-15 09:00' }), ev({ id: '7' })];
    assert.deepEqual(eventosInscritosDoFeed(lista).map(e => e.id), ['7']);
});
