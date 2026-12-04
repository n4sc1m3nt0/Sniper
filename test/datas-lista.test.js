'use strict';
// I1 (C3.10, D207): as datas de início e fim das inscrições, lidas da lista sem browser.
// A fixture real é a lista do 1.º semestre: as UCs do 1.º têm datas, as do 2.º ainda não (células vazias).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { lerDatasDaLista, analisarDatas } = require('../src/datasLista');

const LISTA = fs.readFileSync(path.join(__dirname, 'fixtures', 'real', 'lista.html'), 'utf8');

const tabela = linhas => `<table class="displaytable"><thead><tr>
<th>Código</th><th>Nome</th><th>Regime</th><th>Turmas</th><th>Data Início Inscrições</th><th>Data Fim Inscrições</th><th>&nbsp;</th></tr></thead><tbody>${linhas}</tbody></table>`;
const linha = (codigo, nome, inicio, fim) => `<tr class="lightrow"><td>${codigo}</td><td>${nome}</td><td>1.º Semestre</td><td><label>TP1</label></td><td>${inicio}</td><td>${fim}</td><td><a href="inscrever.do?args=ANON">Inscrições</a></td></tr>`;

test('a lista real: 10 UCs, as 5 do 1.º semestre com datas, as 5 do 2.º ainda sem elas', () => {
    const { ucs, avisos } = lerDatasDaLista(LISTA);
    assert.equal(ucs.length, 10);
    assert.deepEqual(avisos, []);
    const primeiro = ucs.filter(u => u.regime.startsWith('1.'));
    const segundo = ucs.filter(u => u.regime.startsWith('2.'));
    assert.equal(primeiro.length, 5);
    assert.equal(segundo.length, 5);
    for (const u of primeiro) {
        assert.deepEqual(u.inicio, { dia: '2026-09-16', hora: '14:00' });
        assert.deepEqual(u.fim, { dia: '2026-11-30', hora: '10:00' });
    }
    for (const u of segundo) {
        assert.equal(u.inicio, null);
        assert.equal(u.fim, null);
    }
});

test('uma célula vazia é «ainda sem data», não é erro nem aviso', () => {
    const { ucs, avisos } = lerDatasDaLista(tabela(linha('01', 'UC A', '', '')));
    assert.deepEqual(avisos, []);
    assert.equal(ucs[0].inicio, null);
    assert.equal(ucs[0].fim, null);
});

test('as notas de rodapé em <sup> não entram no nome', () => {
    const { ucs } = lerDatasDaLista(tabela(linha('01', 'Análise Matemática II<sup>*</sup>', '', '')));
    assert.equal(ucs[0].nome, 'Análise Matemática II');
});

test('falha fechado: uma data impossível ou com outro formato vira null e um aviso, sem repetir o valor', () => {
    const { ucs, avisos } = lerDatasDaLista(tabela(linha('01', 'UC A', '31-02-2026 10:00', '30-11-2026 25:00') + linha('02', 'UC B', '2026-09-16 14:00', '30-11-2026 10:00')));
    assert.equal(ucs[0].inicio, null);
    assert.equal(ucs[0].fim, null);
    assert.equal(ucs[1].inicio, null);
    assert.deepEqual(ucs[1].fim, { dia: '2026-11-30', hora: '10:00' });
    assert.deepEqual(avisos.map(a => [a.codigo, a.campo, a.motivo]), [['01', 'inicio', 'data-invalida'], ['01', 'fim', 'data-invalida'], ['02', 'inicio', 'data-invalida']]);
    assert.ok(!JSON.stringify(avisos).includes('31-02'));
});

test('um fim antes do início é um aviso (as duas datas ficam, quem decide é quem as usa)', () => {
    const { ucs, avisos } = lerDatasDaLista(tabela(linha('01', 'UC A', '30-11-2026 10:00', '16-09-2026 14:00')));
    assert.deepEqual(ucs[0].inicio, { dia: '2026-11-30', hora: '10:00' });
    assert.deepEqual(avisos.map(a => [a.codigo, a.campo, a.motivo]), [['01', 'fim', 'fim-antes-do-inicio']]);
});

test('sem tabela, ou sem texto, devolve zero UCs e o aviso certo; nunca rebenta', () => {
    assert.deepEqual(lerDatasDaLista('<html><body>erro 503</body></html>'), { ucs: [], avisos: [{ codigo: '', campo: 'lista', motivo: 'sem-tabela' }] });
    for (const mau of [undefined, null, 42, {}, '']) {
        assert.deepEqual(lerDatasDaLista(mau).ucs, []);
    }
});

test('D207: com as mesmas datas em todas as UCs que as têm, o par único chega', () => {
    const analise = analisarDatas(lerDatasDaLista(LISTA).ucs);
    assert.equal(analise.iguais, true);
    assert.equal(analise.grupos.length, 1);
    assert.equal(analise.grupos[0].ucs.length, 5);
    assert.equal(analise.semData.length, 5);
});

test('D207: com datas diferentes por UC há um grupo por par de datas, e as UCs sem data ficam à parte', () => {
    const html = tabela(linha('01', 'A', '16-09-2026 14:00', '30-11-2026 10:00') + linha('02', 'B', '17-09-2026 09:00', '30-11-2026 10:00') + linha('03', 'C', '', ''));
    const analise = analisarDatas(lerDatasDaLista(html).ucs);
    assert.equal(analise.iguais, false);
    assert.equal(analise.grupos.length, 2);
    assert.deepEqual(analise.semData, ['03']);
});

test('sem nenhuma data, «iguais» não é verdade só por não haver nada para comparar', () => {
    const analise = analisarDatas(lerDatasDaLista(tabela(linha('01', 'A', '', ''))).ucs);
    assert.equal(analise.iguais, false);
    assert.deepEqual(analise.grupos, []);
});

test('é um parser puro: não carrega o Playwright nem lê ficheiros', () => {
    const codigo = fs.readFileSync(path.join(__dirname, '..', 'src', 'datasLista.js'), 'utf8');
    assert.ok(!/require\(['"](playwright|node:fs|fs)['"]\)/.test(codigo));
});
