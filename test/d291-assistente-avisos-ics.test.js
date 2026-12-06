'use strict';
// D291 (R296): os avisos do leitor de .ics (eventos que NÃO contaram como hora ocupada: livres, dia inteiro, sem fim) aparecem também no assistente,
// em linhas «AVISO: calendário …» (uma linha cada, cortadas), e a CLI continua a lê-las como texto da proposta. Calendários inventados.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { linhasDeAvisosIcs } = require('../src/calendarioIcs');
const { prepararProposta, linhasDoAssistente } = require('../src/assistente');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const fonte = () => ({
    lista: async () => ler('lista.html'),
    pagina: async uc => { const f = FICHEIROS[uc.posicao - 1]; return { html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }; }
});
const livre = () => ({ ativo: false });
const raiz = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d291-'));
const comCalendario = (dir, texto) => { fs.mkdirSync(path.join(dir, 'calendarios'), { recursive: true }); fs.writeFileSync(path.join(dir, 'calendarios', 'agenda.ics'), texto); };
const cal = (...eventos) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...eventos.flatMap(e => ['BEGIN:VEVENT', ...e.split('|'), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n';
const LIVRE = 'SUMMARY:Aniversario|DTSTART;TZID=Europe/Lisbon:20260914T090000|DTEND;TZID=Europe/Lisbon:20260914T110000|TRANSP:TRANSPARENT';
const DIA_INTEIRO = 'SUMMARY:Feriado|DTSTART;VALUE=DATE:20260914|DTEND;VALUE=DATE:20260915';
const SEMPRE = 'SUMMARY:Emprego|DTSTART;TZID=Europe/Lisbon:20260101T000000|DTEND;TZID=Europe/Lisbon:20260101T235900|RRULE:FREQ=DAILY;UNTIL=20271231';
const proposta = (dir, ucs = ['01000068', '01000079']) => prepararProposta({ fonte: fonte(), ucs, pasta: dir, agendadorAtivo: livre, preferencias: { calendarioIcs: 'agenda.ics' } });

test('linhasDeAvisosIcs: uma linha «AVISO: calendário …» por aviso, sem quebras de linha e cortada a 200', () => {
    assert.deepEqual(linhasDeAvisosIcs(undefined), []);
    assert.deepEqual(linhasDeAvisosIcs([]), []);
    assert.deepEqual(linhasDeAvisosIcs(['«A»: livre.']), ['AVISO: calendário «A»: livre.']);
    const [l] = linhasDeAvisosIcs(['«a\nb\r\n  c»: x']);
    assert.equal(l, 'AVISO: calendário «a b c»: x');
    assert.ok(linhasDeAvisosIcs(['x'.repeat(500)])[0].length <= 200);
});

test('proposta ok com eventos que o leitor não contou: as linhas do assistente trazem um AVISO por evento', async () => {
    const dir = raiz();
    comCalendario(dir, cal(LIVRE, DIA_INTEIRO));
    const r = await proposta(dir);
    assert.equal(r.estado, 'ok');
    const avisos = linhasDoAssistente(r).filter(l => l.startsWith('AVISO: '));
    assert.equal(avisos.length, 2);
    assert.match(avisos.join('\n'), /Aniversario.*livre/);
    assert.match(avisos.join('\n'), /Feriado.*dia inteiro/);
});

test('sem avisos (calendário sem eventos ignorados, ou sem a chave) não há linhas AVISO', async () => {
    const dir = raiz();
    comCalendario(dir, cal('SUMMARY:Cedo|DTSTART;TZID=Europe/Lisbon:20260914T060000|DTEND;TZID=Europe/Lisbon:20260914T070000'));
    assert.equal(linhasDoAssistente(await proposta(dir)).filter(l => l.startsWith('AVISO: ')).length, 0);
    const semChave = await prepararProposta({ fonte: fonte(), ucs: ['01000068', '01000079'], pasta: raiz(), agendadorAtivo: livre, preferencias: {} });
    assert.equal(linhasDoAssistente(semChave).filter(l => l.startsWith('AVISO: ')).length, 0);
});

test('proposta recusada por sobreposição com um evento ignorado ao lado: o aviso aparece e «Nada foi escrito» também', async () => {
    const dir = raiz();
    comCalendario(dir, cal(LIVRE, SEMPRE));
    const r = await proposta(dir);
    assert.equal(r.estado, 'recusada');
    const texto = linhasDoAssistente(r).join('\n');
    assert.match(texto, /AVISO: calendário «Aniversario»/);
    assert.match(texto, /Nada foi escrito/);
});

test('forma que a CLI espera: cada AVISO é uma linha só, com «AVISO: calendário «», até 200 caracteres (o contrato está em cli/test/assistente.test.js)', async () => {
    const dir = raiz();
    comCalendario(dir, cal(LIVRE, DIA_INTEIRO));
    const linhas = linhasDoAssistente(await proposta(dir));
    const avisos = linhas.filter(l => l.startsWith('AVISO: '));
    assert.equal(avisos.length, 2);
    for (const l of avisos) assert.ok(/^AVISO: calendário «[^»\n]+»: /.test(l) && l.length <= 200 && !/[\r\n]/.test(l), l);
    assert.ok(linhas.every(l => !/[\r\n]/.test(l)), 'nenhuma linha traz quebras');
});
