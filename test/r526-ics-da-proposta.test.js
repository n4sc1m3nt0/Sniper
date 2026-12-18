'use strict';
// R526 (item 11): o iA escreve o calendário do horário proposto (outputs/horario-do-ia.ics), com todas as aulas das turmas propostas e a
// sala tirada do título do feed («ALGATP2(DEI - C5.4)»), para o aluno o juntar ao calendário dele.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { aulasDaProposta, escreverIcsDaProposta, NOME_DO_ICS } = require('../src/icsDaProposta');

const ev = (/** @type {string} */ i, /** @type {string} */ f, titulo = 'ALGATP2(DEI - C5.4)') => ({ inicio: 0, fim: 0, inicioStr: i, fimStr: f, titulo });
const retrato = { ucs: [
    { codigo: '1', nome: 'Álgebra', turmas: [{ codigo: 'TP2', eventos: [ev('2027-02-15 09:00', '2027-02-15 11:00'), ev('2027-02-22 09:00', '2027-02-22 11:00')] }, { codigo: 'TP3', eventos: [ev('2027-02-16 09:00', '2027-02-16 11:00')] }] },
    { codigo: '2', nome: 'Física', turmas: [{ codigo: 'T1', eventos: [ev('2027-02-17 14:00', '2027-02-17 16:00', 'FIST1')] }] }
] };
const proposta = { estado: 'ok', escolhas: [{ uc: 'Álgebra', tipo: 'TP', codigo: 'TP2' }, { uc: 'Física', tipo: 'T', codigo: 'T1' }] };

test('526: as aulas da proposta: só as turmas propostas, todas as semanas, com a sala quando o título a traz', () => {
    const aulas = aulasDaProposta(/** @type {any} */ (retrato), /** @type {any} */ (proposta));
    assert.deepEqual(aulas.map(a => [a.uc, a.turma, a.inicio, a.sala]), [
        ['Álgebra', 'TP2', '2027-02-15 09:00', 'DEI - C5.4'], ['Álgebra', 'TP2', '2027-02-22 09:00', 'DEI - C5.4'], ['Física', 'T1', '2027-02-17 14:00', null]
    ]);
    assert.equal(new Set(aulas.map(a => a.id)).size, 3, 'ids únicos');
});

test('526: escreverIcsDaProposta escreve outputs/horario-do-ia.ics; sem aulas, não escreve', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r526i-'));
    const caminho = escreverIcsDaProposta(/** @type {any} */ (retrato), /** @type {any} */ (proposta), pasta, new Date('2026-12-18T00:00:00Z'));
    assert.equal(caminho, path.join(pasta, NOME_DO_ICS));
    const ics = fs.readFileSync(String(caminho), 'utf8');
    assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 3);
    assert.match(ics, /SUMMARY:Álgebra \(TP2\)/);
    assert.match(ics, /LOCATION:DEI - C5.4/);
    assert.equal(escreverIcsDaProposta(/** @type {any} */ (retrato), /** @type {any} */ ({ estado: 'ok', escolhas: [] }), pasta), null);
});

test('526: prepararProposta escreve o calendário e a proposta diz onde está', async () => {
    const { prepararProposta, linhasDoAutopiloto } = require('../src/autopiloto');
    const { fonteDoUniverso } = require('../mock/universo');
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r526i2-'));
    const f = fonteDoUniverso([{ slug: 'a', nome: 'Alfa', tabelas: [{ tipo: 'TP', turmas: [{ codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h' }] }] }]);
    const r = await prepararProposta(/** @type {any} */ ({ fonte: { lista: async () => f.listaHtml, pagina: async (/** @type {any} */ x) => f.paginas[x.posicao - 1] }, pasta, agendadorAtivo: () => ({ ativo: false }), agora: () => new Date('2026-12-17T12:00:00Z') }));
    assert.equal(r.calendario, path.join(pasta, NOME_DO_ICS));
    assert.equal((fs.readFileSync(String(r.calendario), 'utf8').match(/BEGIN:VEVENT/g) ?? []).length, 12);
    assert.ok(linhasDoAutopiloto(/** @type {any} */ (r)).some(l => l.startsWith(`Calendário do horário proposto: ${NOME_DO_ICS}`)));
});
