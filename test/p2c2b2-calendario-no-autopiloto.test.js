'use strict';
// P2c-2b-2 (D287): a chave `preferenciasHorario.calendarioIcs` é só o NOME de um ficheiro de `calendarios/` (a pasta que a policy e o .gitignore cobrem),
// nunca um caminho. O autopiloto lê-o antes de abrir a plataforma, com tamanho máximo, e passa-o à proposta; em falta, ilegível ou fora da regra, não propõe.
// Os calendários são inventados; nenhum `.ics` real foi lido.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { validarCalendarioIcs, lerCalendario, MAXIMO_DO_CALENDARIO } = require('../src/calendarioIcs');
const { validarConfig } = require('../src/config');
const { prepararProposta, linhasDoAutopiloto } = require('../src/autopiloto');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const FICHEIROS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort();
const fonte = (extra = {}) => ({
    lista: async () => ler('lista.html'),
    pagina: async uc => { const f = FICHEIROS[uc.posicao - 1]; return { html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }; },
    ...extra
});
const livre = () => ({ ativo: false });
const raiz = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-cal-'));
const comCalendario = (dir, nome, texto) => { fs.mkdirSync(path.join(dir, 'calendarios'), { recursive: true }); fs.writeFileSync(path.join(dir, 'calendarios', nome), texto); };
const cal = (...eventos) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...eventos.flatMap(e => ['BEGIN:VEVENT', ...e.split('|'), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n';
const SEMPRE = 'SUMMARY:Emprego|DTSTART;TZID=Europe/Lisbon:20260101T000000|DTEND;TZID=Europe/Lisbon:20260101T235900|RRULE:FREQ=DAILY;UNTIL=20271231';

test('validarCalendarioIcs: só um nome de ficheiro .ics, sem pastas, sem «..»; vazio ou ausente é «sem calendário»', () => {
    for (const bom of [undefined, '', 'agenda.ics', 'a b-1_2.ics', 'Agenda.ICS']) assert.deepEqual(validarCalendarioIcs(bom), [], String(bom));
    for (const mau of ['x/y.ics', '../a.ics', '..\\a.ics', '/abs.ics', 'a.txt', '.ics', ' agenda.ics', 'a..ics', 7, null, 'a\0.ics']) {
        assert.match(validarCalendarioIcs(mau)[0] ?? '', /calendarioIcs/, JSON.stringify(mau));
    }
});

test('lerCalendario: lê só ficheiros normais de calendarios/ e recusa com a razão o que falta, é pasta, ligação ou grande demais', () => {
    const dir = raiz();
    comCalendario(dir, 'agenda.ics', 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n');
    assert.deepEqual(lerCalendario('agenda.ics', dir), { estado: 'ok', texto: 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n' });
    assert.match(/** @type {any} */ (lerCalendario('nao-existe.ics', dir)).motivo, /não existe/);
    fs.mkdirSync(path.join(dir, 'calendarios', 'pasta.ics'));
    assert.match(/** @type {any} */ (lerCalendario('pasta.ics', dir)).motivo, /ficheiro normal/);
    fs.writeFileSync(path.join(dir, 'fora.ics'), 'x');
    fs.symlinkSync(path.join(dir, 'fora.ics'), path.join(dir, 'calendarios', 'ligacao.ics'));
    assert.match(/** @type {any} */ (lerCalendario('ligacao.ics', dir)).motivo, /ligação/);
    fs.writeFileSync(path.join(dir, 'calendarios', 'grande.ics'), Buffer.alloc(MAXIMO_DO_CALENDARIO + 1, 65));
    assert.match(/** @type {any} */ (lerCalendario('grande.ics', dir)).motivo, /grande/);
    assert.match(/** @type {any} */ (lerCalendario('../fora.ics', dir)).motivo, /calendarioIcs/); // nunca sai da pasta, mesmo chamado diretamente
});

test('o config valida a chave calendarioIcs com a mesma regra', () => {
    const config = /** @type {any} */ ({ unidadesCurriculares: [{ nome: 'UC', opcoes: ['TP1'] }], preferenciasHorario: { calendarioIcs: 'agenda.ics' } });
    assert.equal(validarConfig(config).preferenciasHorario.calendarioIcs, 'agenda.ics');
    config.preferenciasHorario = { calendarioIcs: '../agenda.ics' };
    assert.throws(() => validarConfig(config), /preferenciasHorario\.calendarioIcs/);
});

test('o autopiloto com calendário em falta não abre a plataforma nem escreve nada', async () => {
    const dir = raiz();
    let pedidos = 0;
    const f = fonte({ lista: async () => { pedidos++; return ''; } });
    const r = await prepararProposta({ fonte: f, pasta: dir, agendadorAtivo: livre, preferencias: { calendarioIcs: 'agenda.ics' } });
    assert.deepEqual([r.estado, r.proposta, r.caminho, pedidos], ['leitura-incompleta', null, null, 0]);
    assert.match(r.motivo ?? '', /calendário.*agenda\.ics.*não existe/);
    assert.match(linhasDoAutopiloto(r).join('\n'), /Nada foi escrito/);
    assert.deepEqual(fs.readdirSync(dir), []);
});

test('o autopiloto lê o calendário: uma hora ocupada sempre cheia recusa a proposta e nomeia o evento', async () => {
    const dir = raiz();
    comCalendario(dir, 'agenda.ics', cal(SEMPRE));
    const r = await prepararProposta({ fonte: fonte(), ucs: ['01000068', '01000079'], pasta: dir, agendadorAtivo: livre, preferencias: { calendarioIcs: 'agenda.ics' } });
    assert.equal(r.estado, 'recusada');
    assert.match(linhasDoAutopiloto(r).join('\n'), /× Indisponível: Emprego — /);
    assert.deepEqual(fs.readdirSync(dir), ['calendarios', 'retratos'], 'não escreveu proposta; a leitura fica (R563)');
});

test('o autopiloto com um evento que o leitor recusa não propõe e diz a razão', async () => {
    const dir = raiz();
    comCalendario(dir, 'agenda.ics', cal('SUMMARY:Reuniao|DTSTART;TZID=Europe/Lisbon:20260916T100000|DTEND;TZID=Europe/Lisbon:20260916T110000|RRULE:FREQ=MONTHLY;COUNT=3'));
    const r = await prepararProposta({ fonte: fonte(), ucs: ['01000068', '01000079'], pasta: dir, agendadorAtivo: livre, preferencias: { calendarioIcs: 'agenda.ics' } });
    assert.equal(r.estado, 'recusada');
    assert.match(linhasDoAutopiloto(r).join('\n'), /Reuniao.*MONTHLY/);
});

test('sem a chave (ou vazia) o autopiloto não procura calendarios/', async () => {
    for (const preferencias of [{}, { calendarioIcs: '' }]) {
        const dir = raiz();
        const r = await prepararProposta({ fonte: fonte(), ucs: ['01000068', '01000079'], pasta: dir, agendadorAtivo: livre, preferencias });
        assert.equal(r.estado, 'ok');
    }
});
