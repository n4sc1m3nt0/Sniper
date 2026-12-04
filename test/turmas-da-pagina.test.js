'use strict';
// I2a (C3.10): a tabela de turmas de uma página de UC (turma, aulas, vagas, estado), lida do HTML sem browser.
// Regra 3: o parser só vale com um teste contra as fixtures reais (test/fixtures/real/), não só contra HTML inventado.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { lerTurmasDaPagina } = require('../src/turmasDaPagina');

const DIR = path.join(__dirname, 'fixtures', 'real');
const pagina = prefixo => fs.readFileSync(path.join(DIR, fs.readdirSync(DIR).find(f => f.startsWith(prefixo) && f.endsWith('.html')) ?? ''), 'utf8');
const contar = (turmas, estado) => turmas.filter(t => t.estado === estado).length;

test('01: 5 turmas, 4 sem vagas e uma escolhida (TP2, com o id do site)', () => {
    const { turmas, avisos } = lerTurmasDaPagina(pagina('01-'));
    assert.deepEqual(avisos, []);
    assert.equal(turmas.length, 5);
    assert.equal(contar(turmas, 'sem-vagas'), 4);
    assert.equal(contar(turmas, 'escolhida'), 1);
    const tp1 = turmas[0];
    assert.deepEqual({ codigo: tp1.codigo, vagas: tp1.vagas, estado: tp1.estado, id: tp1.id }, { codigo: 'TP1', vagas: 0, estado: 'sem-vagas', id: '248019' });
    assert.deepEqual({ codigo: turmas[1].codigo, estado: turmas[1].estado, id: turmas[1].id }, { codigo: 'TP2', estado: 'escolhida', id: '248020' });
});

test('a nota de rodapé «1)» não entra no código da turma', () => {
    for (const t of lerTurmasDaPagina(pagina('01-')).turmas) assert.match(t.codigo, /^[A-Z]+(?:\/[A-Z]+)*\d+$/);
});

test('03 e 04: as turmas de todas as tabelas da página (a 04 tem duas)', () => {
    const tres = lerTurmasDaPagina(pagina('03-')).turmas;
    const quatro = lerTurmasDaPagina(pagina('04-')).turmas;
    assert.equal(tres.length, 10);
    assert.equal(quatro.length, 10);
    assert.equal(contar(tres, 'sem-vagas'), 6);
    assert.equal(contar(quatro, 'escolhida'), 2);
    assert.equal(new Set(quatro.map(t => t.id)).size, 10);
});

test('06 a 08: páginas sem a coluna «Inscrever» (2.º semestre): as vagas lêem-se, o estado é «sem-coluna»', () => {
    const seis = lerTurmasDaPagina(pagina('06-')).turmas;
    const sete = lerTurmasDaPagina(pagina('07-')).turmas;
    const oito = lerTurmasDaPagina(pagina('08-')).turmas;
    assert.deepEqual([seis.length, sete.length, oito.length], [5, 9, 4]);
    for (const t of [...seis, ...sete, ...oito]) {
        assert.equal(t.estado, 'sem-coluna');
        assert.ok(t.vagas !== null && Number.isInteger(t.vagas) && t.vagas >= 0);
    }
    assert.deepEqual({ codigo: oito[0].codigo, vagas: oito[0].vagas }, { codigo: 'T/TP1', vagas: 91 });
});

test('09 e 10: sem tabela de turmas devolve zero turmas e o aviso certo', () => {
    for (const p of ['09-', '10-']) {
        assert.deepEqual(lerTurmasDaPagina(pagina(p)), { turmas: [], avisos: [{ campo: 'pagina', motivo: 'sem-tabela' }] });
    }
});

const tabela = linhas => `<table><thead><tr><th>Turma</th><th>Docente(s)</th><th>Número Aulas</th><th>Vagas</th><th>Ver Horário</th><th>Inscrever</th></tr></thead><tbody>${linhas}</tbody></table>`;
const linha = (codigo, aulas, vagas, id, ultima) => `<tr><td>${codigo}</td><td>Docente 1</td><td>${aulas}</td><td>${vagas}</td><td><input type="checkbox" name="visibilidade" value="${id}"></td><td>${ultima}</td></tr>`;

test('uma turma com a caixa «inscrever» por marcar está livre; marcada, escolhida', () => {
    const html = tabela(linha('TP1', 10, 3, '11', '<input type="checkbox" name="inscrever" value="11">') + linha('TP2', 10, 2, '12', '<input type="checkbox" name="inscrever" value="12" checked="checked">'));
    assert.deepEqual(lerTurmasDaPagina(html).turmas.map(t => [t.codigo, t.vagas, t.estado]), [['TP1', 3, 'livre'], ['TP2', 2, 'escolhida']]);
});

test('falha fechado: vagas ilegíveis viram null e um aviso; um id que não é número fica null', () => {
    const { turmas, avisos } = lerTurmasDaPagina(tabela(linha('TP1', 10, 'muitas', 'x1', '<input type="checkbox" name="inscrever" value="1">')));
    assert.equal(turmas[0].vagas, null);
    assert.equal(turmas[0].id, null);
    assert.deepEqual(avisos, [{ campo: 'vagas', motivo: 'vagas-ilegivel', turma: 'TP1' }]);
});

test('falha fechado: uma linha com outro número de células que o cabeçalho não entra, e fica um aviso', () => {
    const html = tabela(linha('TP1', 10, 3, '11', '<input type="checkbox" name="inscrever" value="11">') + '<tr><td>TP2</td><td>3</td><td><input type="checkbox" name="visibilidade" value="12"></td></tr>');
    const { turmas, avisos } = lerTurmasDaPagina(html);
    assert.deepEqual(turmas.map(t => t.codigo), ['TP1']);
    assert.deepEqual(avisos, [{ campo: 'linha', motivo: 'linha-inesperada' }]);
});

test('não rebenta com entradas más', () => {
    for (const mau of [undefined, null, 42, {}, '']) assert.deepEqual(lerTurmasDaPagina(mau).turmas, []);
});

test('é um parser puro: não carrega o Playwright nem lê ficheiros', () => {
    const codigo = fs.readFileSync(path.join(__dirname, '..', 'src', 'turmasDaPagina.js'), 'utf8');
    assert.ok(!/require\(['"](playwright|node:fs|fs)['"]\)/.test(codigo));
});
