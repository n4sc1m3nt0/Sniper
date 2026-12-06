'use strict';
// P2c-2a (D282): o leitor de iCalendar para as horas indisponíveis do utilizador. Puro: recebe o texto de um `.ics` e uma janela de datas, não lê
// ficheiros. Dá as horas ocupadas em hora de parede de Lisboa («AAAA-MM-DD HH:MM»), lê só eventos com hora (os de dia inteiro ficam de fora, com um
// aviso) e RECUSA, com a razão, o que não sabe expandir: nunca adivinha, porque uma hora ocupada que se perde faz a proposta escolher uma turma
// em cima do emprego do utilizador. Todos os calendários destes testes são inventados.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { lerIcs } = require('../src/leitorIcs');

const JANELA = { de: '2026-09-01', ate: '2026-12-31' };
const cal = (...eventos) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//teste//PT', ...eventos.flat(), 'END:VCALENDAR'].join('\r\n') + '\r\n';
const vev = (...linhas) => ['BEGIN:VEVENT', ...linhas, 'END:VEVENT'];
const horas = r => r.eventos.map(e => `${e.inicioStr}|${e.fimStr}`);

test('UTC: converte para a hora de parede de Lisboa, no verão (UTC+1) e no inverno (UTC+0)', () => {
    const verao = lerIcs(cal(vev('SUMMARY:Emprego', 'DTSTART:20260915T080000Z', 'DTEND:20260915T093000Z')), { janela: JANELA });
    assert.deepEqual(horas(verao), ['2026-09-15 09:00|2026-09-15 10:30']);
    assert.equal(verao.eventos[0].nome, 'Emprego');
    const inverno = lerIcs(cal(vev('SUMMARY:Emprego', 'DTSTART:20261215T080000Z', 'DTEND:20261215T093000Z')), { janela: JANELA });
    assert.deepEqual(horas(inverno), ['2026-12-15 08:00|2026-12-15 09:30']);
});

test('TZID de Lisboa e hora flutuante ficam como estão; outro fuso (Nova Iorque) é convertido', () => {
    const lisboa = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20260915T090000', 'DTEND;TZID=Europe/Lisbon:20260915T100000')), { janela: JANELA });
    assert.deepEqual(horas(lisboa), ['2026-09-15 09:00|2026-09-15 10:00']);
    const flutuante = lerIcs(cal(vev('SUMMARY:A', 'DTSTART:20260915T090000', 'DTEND:20260915T100000')), { janela: JANELA });
    assert.deepEqual(horas(flutuante), ['2026-09-15 09:00|2026-09-15 10:00']);
    const nova = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=America/New_York:20260915T090000', 'DTEND;TZID=America/New_York:20260915T100000')), { janela: JANELA });
    assert.deepEqual(horas(nova), ['2026-09-15 14:00|2026-09-15 15:00']); // EDT (−4) e WEST (+1): 5 horas de diferença
    const outraSemana = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=America/New_York:20261026T090000', 'DTEND;TZID=America/New_York:20261026T100000')), { janela: JANELA });
    assert.deepEqual(horas(outraSemana), ['2026-10-26 13:00|2026-10-26 14:00']); // Lisboa já em WET (+0), Nova Iorque ainda em EDT: 4 horas
});

test('linhas dobradas, texto com escapes e fins de linha só com LF', () => {
    const texto = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:Emprego\\, turno da', '  manhã', 'DTSTART:20260915T090000', 'DTEND:20260915T100000', 'END:VEVENT', 'END:VCALENDAR'].join('\n');
    const r = lerIcs(texto, { janela: JANELA });
    assert.equal(r.eventos[0].nome, 'Emprego, turno da manhã');
    assert.deepEqual(horas(r), ['2026-09-15 09:00|2026-09-15 10:00']);
});

test('DURATION em vez de DTEND; sem fim nem duração não conta e avisa', () => {
    const r = lerIcs(cal(vev('SUMMARY:A', 'DTSTART:20260915T090000', 'DURATION:PT1H30M')), { janela: JANELA });
    assert.deepEqual(horas(r), ['2026-09-15 09:00|2026-09-15 10:30']);
    const semFim = lerIcs(cal(vev('SUMMARY:Lembrete', 'DTSTART:20260915T090000')), { janela: JANELA });
    assert.deepEqual(semFim.eventos, []);
    assert.equal(semFim.avisos.length, 1);
    assert.match(semFim.avisos[0], /Lembrete/);
    assert.match(semFim.avisos[0], /duração/);
});

test('evento de dia inteiro fica de fora, com um aviso que o nomeia', () => {
    const r = lerIcs(cal(vev('SUMMARY:Férias', 'DTSTART;VALUE=DATE:20260915', 'DTEND;VALUE=DATE:20260916')), { janela: JANELA });
    assert.deepEqual(r.eventos, []);
    assert.deepEqual(r.recusados, []);
    assert.equal(r.avisos.length, 1);
    assert.match(r.avisos[0], /Férias/);
    assert.match(r.avisos[0], /dia inteiro/);
});

test('semanal com BYDAY e UNTIL em UTC: o limite é inclusivo e conta como instante', () => {
    const r = lerIcs(cal(vev('SUMMARY:Emprego', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20260928T090000Z')), { janela: JANELA });
    assert.deepEqual(r.eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-16 10:00', '2026-09-21 10:00', '2026-09-23 10:00', '2026-09-28 10:00']); // seg 28 às 10:00 de Lisboa é 09:00Z
    const antes = lerIcs(cal(vev('SUMMARY:Emprego', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20260928T085959Z')), { janela: JANELA });
    assert.equal(antes.eventos.length, 4); // um segundo antes, a segunda 28 já não entra
});

test('COUNT conta as ocorrências da regra, e o EXDATE tira-as sem as descontar', () => {
    const base = ['SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=3'];
    assert.deepEqual(lerIcs(cal(vev(...base)), { janela: JANELA }).eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-16 10:00', '2026-09-21 10:00']);
    const comExdate = lerIcs(cal(vev(...base, 'EXDATE;TZID=Europe/Lisbon:20260916T100000')), { janela: JANELA });
    assert.deepEqual(comExdate.eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-21 10:00']); // não passa a 4: o 16 contava para o COUNT
});

test('EXDATE com várias datas na mesma linha, em UTC, e com uma data só', () => {
    const base = ['SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=5'];
    const r = lerIcs(cal(vev(...base, 'EXDATE:20260921T090000Z,20260928T090000Z', 'EXDATE;VALUE=DATE:20261005')), { janela: JANELA });
    assert.deepEqual(r.eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-10-12 10:00']);
});

test('INTERVAL=2 salta semanas, com vários dias por semana', () => {
    const um = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;COUNT=3')), { janela: JANELA });
    assert.deepEqual(um.eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-28 10:00', '2026-10-12 10:00']);
    const dois = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=4')), { janela: JANELA });
    assert.deepEqual(dois.eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-16 10:00', '2026-09-28 10:00', '2026-09-30 10:00']);
});

test('sem BYDAY a regra semanal usa o dia da semana do DTSTART', () => {
    const r = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20260916T100000', 'DTEND;TZID=Europe/Lisbon:20260916T120000', 'RRULE:FREQ=WEEKLY;COUNT=3')), { janela: JANELA });
    assert.deepEqual(r.eventos.map(e => e.inicioStr), ['2026-09-16 10:00', '2026-09-23 10:00', '2026-09-30 10:00']);
});

test('mudança de hora: a regra num fuso mantém a hora de parede; a regra em UTC mantém o instante', () => {
    const lisboa = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20261019T090000', 'DTEND;TZID=Europe/Lisbon:20261019T100000', 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3')), { janela: JANELA });
    assert.deepEqual(lisboa.eventos.map(e => e.inicioStr.slice(11)), ['09:00', '09:00', '09:00']); // 19 e 26 de outubro, 2 de novembro; a 25 o verão acaba
    const utc = lerIcs(cal(vev('SUMMARY:A', 'DTSTART:20261019T080000Z', 'DTEND:20261019T090000Z', 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3')), { janela: JANELA });
    assert.deepEqual(utc.eventos.map(e => e.inicioStr), ['2026-10-19 09:00', '2026-10-26 08:00', '2026-11-02 08:00']);
    const nova = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=America/New_York:20261019T090000', 'DTEND;TZID=America/New_York:20261019T100000', 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3')), { janela: JANELA });
    assert.deepEqual(nova.eventos.map(e => e.inicioStr), ['2026-10-19 14:00', '2026-10-26 13:00', '2026-11-02 14:00']); // Lisboa e Nova Iorque mudam em semanas diferentes
});

test('regra sem fim: só dá o que cai dentro da janela', () => {
    const r = lerIcs(cal(vev('SUMMARY:A', 'DTSTART;TZID=Europe/Lisbon:20260105T100000', 'DTEND;TZID=Europe/Lisbon:20260105T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE')), { janela: { de: '2026-09-14', ate: '2026-09-27' } });
    assert.deepEqual(r.eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-16 10:00', '2026-09-21 10:00', '2026-09-23 10:00']);
});

test('um evento que atravessa a meia-noite entra se tocar a janela, mesmo só pelo fim', () => {
    const noite = cal(vev('SUMMARY:Turno', 'DTSTART:20260915T230000', 'DTEND:20260916T010000'));
    const r = lerIcs(noite, { janela: { de: '2026-09-16', ate: '2026-09-16' } });
    assert.deepEqual(horas(r), ['2026-09-15 23:00|2026-09-16 01:00']);
    assert.deepEqual(lerIcs(noite, { janela: { de: '2026-09-17', ate: '2026-09-30' } }).eventos, []);
});

test('eventos fora da janela não entram; a saída vem ordenada', () => {
    const r = lerIcs(cal(
        vev('SUMMARY:C', 'DTSTART:20260918T090000', 'DTEND:20260918T100000'),
        vev('SUMMARY:A', 'DTSTART:20260915T090000', 'DTEND:20260915T100000'),
        vev('SUMMARY:Fora', 'DTSTART:20250915T090000', 'DTEND:20250915T100000')
    ), { janela: JANELA });
    assert.deepEqual(r.eventos.map(e => e.nome), ['A', 'C']);
});

test('cancelado não conta (sem aviso); marcado como livre não conta e avisa', () => {
    const r = lerIcs(cal(
        vev('SUMMARY:Cancelado', 'DTSTART:20260915T090000', 'DTEND:20260915T100000', 'STATUS:CANCELLED'),
        vev('SUMMARY:Livre', 'DTSTART:20260916T090000', 'DTEND:20260916T100000', 'TRANSP:TRANSPARENT'),
        vev('SUMMARY:Ocupado', 'DTSTART:20260917T090000', 'DTEND:20260917T100000', 'TRANSP:OPAQUE')
    ), { janela: JANELA });
    assert.deepEqual(r.eventos.map(e => e.nome), ['Ocupado']);
    assert.equal(r.avisos.length, 1);
    assert.match(r.avisos[0], /Livre/);
});

test('uma ocorrência alterada (RECURRENCE-ID) substitui a original; uma cancelada tira-a', () => {
    const mestre = vev('UID:x1', 'SUMMARY:Emprego', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3');
    const movida = vev('UID:x1', 'SUMMARY:Emprego', 'RECURRENCE-ID;TZID=Europe/Lisbon:20260921T100000', 'DTSTART;TZID=Europe/Lisbon:20260922T140000', 'DTEND;TZID=Europe/Lisbon:20260922T150000');
    const r = lerIcs(cal(mestre, movida), { janela: JANELA });
    assert.deepEqual(horas(r), ['2026-09-14 10:00|2026-09-14 12:00', '2026-09-22 14:00|2026-09-22 15:00', '2026-09-28 10:00|2026-09-28 12:00']);
    const cancelada = vev('UID:x1', 'SUMMARY:Emprego', 'RECURRENCE-ID;TZID=Europe/Lisbon:20260928T100000', 'DTSTART;TZID=Europe/Lisbon:20260928T100000', 'DTEND;TZID=Europe/Lisbon:20260928T120000', 'STATUS:CANCELLED');
    assert.deepEqual(lerIcs(cal(mestre, cancelada), { janela: JANELA }).eventos.map(e => e.inicioStr), ['2026-09-14 10:00', '2026-09-21 10:00']);
});

test('RECURRENCE-ID com RANGE (esta e as seguintes) é recusado, não adivinhado', () => {
    const mestre = vev('UID:x2', 'SUMMARY:Emprego', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3');
    const seguintes = vev('UID:x2', 'SUMMARY:Emprego', 'RECURRENCE-ID;RANGE=THISANDFUTURE;TZID=Europe/Lisbon:20260921T100000', 'DTSTART;TZID=Europe/Lisbon:20260921T140000', 'DTEND;TZID=Europe/Lisbon:20260921T160000');
    const r = lerIcs(cal(mestre, seguintes), { janela: JANELA });
    assert.equal(r.recusados.length, 1);
    assert.match(r.recusados[0].motivo, /seguintes|THISANDFUTURE/);
});

test('o que não se sabe expandir é recusado com a razão, e os outros eventos continuam a ser lidos', () => {
    const base = ['SUMMARY:Mau', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000'];
    const bom = vev('SUMMARY:Bom', 'DTSTART:20260915T090000', 'DTEND:20260915T100000');
    /** @type {[string[], RegExp][]} */
    const casos = [
        [[...base, 'RRULE:FREQ=DAILY;BYDAY=MO;COUNT=3'], /BYDAY/],
        [[...base, 'RRULE:FREQ=MONTHLY;COUNT=3'], /MONTHLY|semanal/i],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=1MO;COUNT=3'], /posição/],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=MO;BYSETPOS=1;COUNT=3'], /BYSETPOS/],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3;UNTIL=20261201T000000Z'], /UNTIL.*COUNT|COUNT.*UNTIL/],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=MO;INTERVAL=0'], /INTERVAL/],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=TU;COUNT=3'], /DTSTART/],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3', 'RDATE;TZID=Europe/Lisbon:20260917T100000'], /RDATE/],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3', 'EXRULE:FREQ=WEEKLY;BYDAY=MO'], /EXRULE/],
        [[...base, 'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=3', 'RRULE:FREQ=WEEKLY;BYDAY=WE;COUNT=3'], /RRULE/],
        [['SUMMARY:Mau', 'DTSTART;TZID=Customized Time Zone:20260914T100000', 'DTEND;TZID=Customized Time Zone:20260914T120000'], /Customized Time Zone/],
        [['SUMMARY:Mau', 'DTEND:20260914T120000'], /DTSTART/]
    ];
    for (const [linhas, motivo] of casos) {
        const r = lerIcs(cal(vev(...linhas), bom), { janela: JANELA });
        assert.equal(r.recusados.length, 1, linhas.join(' | '));
        assert.match(r.recusados[0].motivo, motivo, linhas.join(' | '));
        assert.equal(r.recusados[0].nome, 'Mau');
        assert.deepEqual(r.eventos.map(e => e.nome), ['Bom'], linhas.join(' | ')); // o evento recusado não deixa nada para trás
    }
});

test('uma série que começa há séculos é recusada em vez de percorrida', () => {
    let segunda = Date.UTC(1500, 0, 1);
    while (new Date(segunda).getUTCDay() !== 1) segunda += 86400000;
    const dia = new Date(segunda).toISOString().slice(0, 10).replace(/-/g, '');
    const r = lerIcs(cal(vev('SUMMARY:Antiga', `DTSTART;TZID=Europe/Lisbon:${dia}T100000`, `DTEND;TZID=Europe/Lisbon:${dia}T110000`, 'RRULE:FREQ=WEEKLY;BYDAY=MO')), { janela: JANELA });
    assert.deepEqual(r.eventos, []);
    assert.equal(r.recusados.length, 1);
    assert.match(r.recusados[0].motivo, /semanas/);
});

test('o VALARM dentro do evento e o VTIMEZONE do calendário não viram eventos nem estragam a leitura', () => {
    const vtimezone = ['BEGIN:VTIMEZONE', 'TZID:Europe/Lisbon', 'BEGIN:DAYLIGHT', 'DTSTART:19700329T010000', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100', 'END:DAYLIGHT', 'END:VTIMEZONE'];
    const comAlarme = vev('BEGIN:VALARM', 'ACTION:EMAIL', 'SUMMARY:Alarme', 'TRIGGER:-PT15M', 'END:VALARM', 'SUMMARY:Emprego', 'DTSTART;TZID=Europe/Lisbon:20260915T090000', 'DTEND;TZID=Europe/Lisbon:20260915T100000', 'LOCATION:Porto');
    const r = lerIcs(cal(vtimezone, comAlarme), { janela: JANELA });
    assert.deepEqual(horas(r), ['2026-09-15 09:00|2026-09-15 10:00']);
    assert.equal(r.eventos[0].nome, 'Emprego');
    assert.deepEqual(r.recusados, []);
    assert.deepEqual(r.avisos, []); // o DTSTART do VTIMEZONE não foi lido como um evento sem fim
});

test('evento sem título tem um nome por omissão', () => {
    const r = lerIcs(cal(vev('DTSTART:20260915T090000', 'DTEND:20260915T100000')), { janela: JANELA });
    assert.equal(r.eventos[0].nome, '(sem título)');
});

test('o que não é um calendário, e uma janela inválida, lançam um erro em português', () => {
    assert.throws(() => lerIcs('isto não é um calendário', { janela: JANELA }), /\.ics/);
    assert.throws(() => lerIcs('', { janela: JANELA }), /\.ics/);
    assert.throws(() => lerIcs(cal(), /** @type {any} */ ({})), /janela/);
    assert.throws(() => lerIcs(cal(), { janela: { de: '2026-12-31', ate: '2026-09-01' } }), /janela/);
    assert.throws(() => lerIcs(cal(), { janela: { de: '1/9/2026', ate: '2026-12-31' } }), /janela/);
    assert.deepEqual(lerIcs(cal(), { janela: JANELA }), { eventos: [], avisos: [], recusados: [] }); // um calendário vazio é válido
});

test('é puro: o módulo não lê ficheiros nem abre a rede', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'src', 'leitorIcs.js'), 'utf8');
    assert.doesNotMatch(fonte, /require\(\s*['"](?:node:)?(?:fs|path|child_process|http|https|net|os)(?:\/promises)?['"]\s*\)/);
    assert.doesNotMatch(fonte, /\bfetch\(/);
});

// R290 (D284): FREQ=DAILY, com INTERVAL, UNTIL, COUNT e EXDATE; BYDAY com FREQ=DAILY (um filtro) continua recusado.
test('FREQ=DAILY: COUNT, INTERVAL com UNTIL, e o EXDATE sem descontar do COUNT', () => {
    const ev = (...regras) => vev('SUMMARY:Turno', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', ...regras);
    const contagem = lerIcs(cal(ev('RRULE:FREQ=DAILY;COUNT=3')), { janela: JANELA });
    assert.deepEqual(horas(contagem), ['2026-09-14 10:00|2026-09-14 12:00', '2026-09-15 10:00|2026-09-15 12:00', '2026-09-16 10:00|2026-09-16 12:00']);
    const alternados = lerIcs(cal(ev('RRULE:FREQ=DAILY;INTERVAL=2;UNTIL=20260920T000000Z')), { janela: JANELA });
    assert.deepEqual(horas(alternados).map(h => h.slice(0, 10)), ['2026-09-14', '2026-09-16', '2026-09-18']);
    const excecao = lerIcs(cal(ev('RRULE:FREQ=DAILY;COUNT=4', 'EXDATE;TZID=Europe/Lisbon:20260915T100000')), { janela: JANELA });
    assert.deepEqual(horas(excecao).map(h => h.slice(0, 10)), ['2026-09-14', '2026-09-16', '2026-09-17']);
    assert.deepEqual(contagem.recusados, []);
});

test('FREQ=DAILY: a hora de parede mantém-se na mudança de hora (25 de outubro) e só entram os dias da janela', () => {
    const r = lerIcs(cal(vev('SUMMARY:Turno', 'DTSTART;TZID=Europe/Lisbon:20261024T090000', 'DTEND;TZID=Europe/Lisbon:20261024T100000', 'RRULE:FREQ=DAILY;COUNT=5')), { janela: { de: '2026-10-25', ate: '2026-10-27' } });
    assert.deepEqual(horas(r), ['2026-10-25 09:00|2026-10-25 10:00', '2026-10-26 09:00|2026-10-26 10:00', '2026-10-27 09:00|2026-10-27 10:00']);
    const utc = lerIcs(cal(vev('SUMMARY:Turno', 'DTSTART:20261024T080000Z', 'DTEND:20261024T090000Z', 'RRULE:FREQ=DAILY;COUNT=3')), { janela: JANELA });
    assert.deepEqual(horas(utc).map(h => h.slice(0, 16)), ['2026-10-24 09:00', '2026-10-25 08:00', '2026-10-26 08:00']); // em UTC o instante mantém-se: a hora de parede muda
});

test('FREQ=DAILY sem fim: só conta o que cai dentro da janela', () => {
    const r = lerIcs(cal(vev('SUMMARY:Turno', 'DTSTART;TZID=Europe/Lisbon:20260901T090000', 'DTEND;TZID=Europe/Lisbon:20260901T100000', 'RRULE:FREQ=DAILY')), { janela: { de: '2026-09-10', ate: '2026-09-12' } });
    assert.deepEqual(horas(r).map(h => h.slice(0, 10)), ['2026-09-10', '2026-09-11', '2026-09-12']);
});

test('FREQ=DAILY: um UNTIL só com data inclui esse dia', () => {
    const r = lerIcs(cal(vev('SUMMARY:Turno', 'DTSTART;TZID=Europe/Lisbon:20260914T100000', 'DTEND;TZID=Europe/Lisbon:20260914T120000', 'RRULE:FREQ=DAILY;UNTIL=20260916')), { janela: JANELA });
    assert.deepEqual(horas(r).map(h => h.slice(0, 10)), ['2026-09-14', '2026-09-15', '2026-09-16']);
});
