'use strict';
// I2b (C3.10): o modelo único da plataforma: a lista, as páginas das UCs e os feeds de horários, juntos sem browser.
// Regra 3: vale contra as fixtures reais. Nota: o mock ainda não tem a coluna «Vagas» nem as colunas de datas, por isso não serve aqui (ver D248).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montarRetrato } = require('../src/retrato');

const DIR = path.join(__dirname, 'fixtures', 'real');
const ler = nome => fs.readFileSync(path.join(DIR, nome), 'utf8');
const LISTA = ler('lista.html');
const PAGINAS = fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort()
    .map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }));
const retrato = montarRetrato({ listaHtml: LISTA, paginas: PAGINAS });
const uc = codigo => {
    const achada = retrato.ucs.find(u => u.codigo === codigo);
    if (!achada) throw new Error(`UC ${codigo} em falta no retrato`);
    return achada;
};

test('as 10 UCs da lista, pela ordem da lista, cada uma com a sua página', () => {
    assert.equal(retrato.ucs.length, 10);
    assert.deepEqual(retrato.ucs.map(u => u.codigo).slice(0, 3), ['01000010', '01000032', '01000043']);
    assert.ok(retrato.ucs.every(u => u.pagina === true));
});

test('as datas vêm da lista: o 1.º semestre com datas, o 2.º ainda sem elas (D207)', () => {
    assert.deepEqual(uc('01000010').inicio, { dia: '2026-09-16', hora: '14:00' });
    assert.equal(uc('01000068').inicio, null);
    assert.equal(retrato.datas.iguais, true);
    assert.equal(retrato.datas.semData.length, 5);
});

test('01: as turmas com vagas, estado e horário (o horário vem do feed, pelo id da turma)', () => {
    const turmas = uc('01000010').turmas;
    assert.equal(turmas.length, 5);
    assert.deepEqual({ ...turmas[0], aulas: undefined, eventos: undefined, docentes: undefined }, { codigo: 'TP1', tipo: 'TP', id: '248019', aulas: undefined, eventos: undefined, docentes: undefined, vagas: 0, estado: 'sem-vagas', horario: 'seg 09:00–11:00, qua 09:00–11:00, qua 14:30–16:30' });
    assert.deepEqual([turmas[1].codigo, turmas[1].estado, turmas[1].horario], ['TP2', 'escolhida', 'seg 11:00–13:00, qua 11:00–13:00, qua 14:30–16:30']);
});

test('I3: cada turma com horário leva os seus eventos (minutos UTC, início antes do fim), sem docentes', () => {
    for (const t of uc('01000010').turmas) {
        assert.ok(t.eventos.length >= 3, `${t.codigo} sem eventos`);
        assert.ok(t.eventos.every(e => Number.isFinite(e.inicio) && e.inicio < e.fim && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(e.inicioStr)));
        assert.ok(t.eventos.every(e => Object.keys(e).sort().join() === 'fim,fimStr,inicio,inicioStr,titulo'));
    }
    assert.deepEqual(uc('01000085').turmas, []);
});

test('08: as quatro turmas com horário, mesmo sem a coluna «Inscrever»', () => {
    const turmas = uc('01000079').turmas;
    assert.equal(turmas.length, 4);
    assert.equal(turmas[0].horario, 'ter 09:00–11:00, qui 09:00–11:00');
    assert.ok(turmas.every(t => t.estado === 'sem-coluna' && t.horario));
});

test('09 e 10: o feed traz os mesmos ids da 08 com outro nome, mas a página não tem turmas: nenhum horário entra e fica o aviso', () => {
    for (const codigo of ['01000085', '01000103']) {
        assert.deepEqual(uc(codigo).turmas, []);
        const avisos = retrato.avisos.filter(a => a.uc === codigo);
        assert.ok(avisos.some(a => a.motivo === 'feed-sem-turma' && a.n === 92));
    }
    assert.ok(!retrato.avisos.some(a => a.uc === '01000079' && a.motivo === 'feed-sem-turma'));
});

test('os eventos das turmas inscritas noutras UCs (classeHorario2) nunca entram na UC da página', () => {
    const outras = PAGINAS[0].feed.filter(e => /classeHorario2/.test(e.className || '')).length;
    assert.ok(outras > 0);
    const total = retrato.ucs.reduce((n, u) => n + u.turmas.length, 0);
    assert.equal(total, 5 + 4 + 10 + 10 + 5 + 5 + 9 + 4);
    assert.ok(!retrato.avisos.some(a => a.uc === '01000010' && a.motivo === 'evento-sem-turma'));
});

test('minimização: os docentes só estão no campo `docentes` das turmas (P2e-2a, D298); nada mais de pessoal', () => {
    const semDocentes = JSON.stringify(retrato, (chave, valor) => (chave === 'docentes' ? undefined : valor));
    assert.ok(!/Docente/.test(semDocentes));
    const texto = JSON.stringify(retrato);
    assert.ok(!/args=/.test(texto));
});

test('uma página de uma UC que não está na lista dá aviso e não entra; uma UC da lista sem página fica com pagina=false', () => {
    const so01 = montarRetrato({ listaHtml: LISTA, paginas: [PAGINAS[0]] });
    assert.equal(so01.ucs.length, 10);
    assert.equal(so01.ucs.filter(u => u.pagina).length, 1);
    assert.ok(so01.ucs.filter(u => !u.pagina).every(u => u.turmas.length === 0));
    const semLista = montarRetrato({ listaHtml: '<html></html>', paginas: [PAGINAS[0]] });
    assert.deepEqual(semLista.ucs, []);
    assert.ok(semLista.avisos.some(a => a.uc === '01000010' && a.motivo === 'uc-fora-da-lista'));
});

test('uma página sem o cabeçalho «Nome - código» dá aviso e não entra', () => {
    const r = montarRetrato({ listaHtml: LISTA, paginas: [{ html: '<html><body>erro</body></html>', feed: [] }] });
    assert.ok(r.avisos.some(a => a.motivo === 'pagina-sem-codigo'));
    assert.ok(r.ucs.every(u => !u.pagina));
});

test('um feed que não é uma lista, ou eventos estranhos, não rebentam nem inventam horários', () => {
    for (const feed of [null, {}, 'x', [null, 3, {}, { id: 1 }]]) {
        const r = montarRetrato({ listaHtml: LISTA, paginas: [{ html: PAGINAS[0].html, feed }] });
        assert.ok(r.ucs[0].pagina && r.ucs[0].turmas.length === 5 && r.ucs[0].turmas.every(t => t.horario === null));
    }
    for (const mau of [undefined, null, 42, {}]) assert.deepEqual(montarRetrato(mau).ucs, []);
});

test('um evento com a data ilegível não dá horário e fica contado no aviso', () => {
    const feed = PAGINAS[0].feed.map(e => (e.id === 248019 || e.id === '248019' ? { ...e, start: 'amanhã' } : e));
    const r = montarRetrato({ listaHtml: LISTA, paginas: [{ html: PAGINAS[0].html, feed }] });
    assert.equal(r.ucs[0].turmas[0].horario, null);
    assert.deepEqual(r.avisos.filter(a => a.motivo === 'evento-sem-turma').map(a => [a.uc, a.n]), [['01000010', 9]]);
    assert.ok(r.ucs[0].turmas[1].horario);
});

test('um evento com o código da turma certo mas o id de outra não entra (liga-se pelos dois)', () => {
    const feed = PAGINAS[0].feed.map(e => (String(e.id) === '248019' ? { ...e, id: '999999' } : e));
    const r = montarRetrato({ listaHtml: LISTA, paginas: [{ html: PAGINAS[0].html, feed }] });
    assert.equal(r.ucs[0].turmas[0].horario, null);
    assert.deepEqual(r.avisos.filter(a => a.motivo === 'evento-sem-turma').map(a => [a.uc, a.n]), [['01000010', 9]]);
});

test('um evento com o id da turma certa mas outro código de turma também não entra', () => {
    const feed = PAGINAS[0].feed.map(e => (String(e.id) === '248019' ? { ...e, text: '<b>Turma: </b>TP9<br>' } : e));
    const r = montarRetrato({ listaHtml: LISTA, paginas: [{ html: PAGINAS[0].html, feed }] });
    assert.equal(r.ucs[0].turmas[0].horario, null);
    assert.deepEqual(r.avisos.filter(a => a.motivo === 'evento-sem-turma').map(a => [a.uc, a.n]), [['01000010', 9]]);
});

test('é puro: não carrega o Playwright nem lê ficheiros', () => {
    const codigo = fs.readFileSync(path.join(__dirname, '..', 'src', 'retrato.js'), 'utf8');
    assert.ok(!/require\(['"](playwright|node:fs|fs)['"]\)/.test(codigo));
});
