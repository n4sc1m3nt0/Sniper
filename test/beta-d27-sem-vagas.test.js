'use strict';
// Decisão 27 (R456, aceite pelo dono na R457): com as inscrições abertas, uma turma «Sem vagas» custa mais que qualquer preferência; fica só se
// nenhuma outra couber sem sobreposições, e o motivo di-lo. Antes da abertura (sem a coluna «Inscrever») nada muda.
const test = require('node:test');
const assert = require('node:assert/strict');
const { gerarUniverso, fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');

const propor = (/** @type {any[]} */ ucs, /** @type {any} */ preferencias = {}) => propostaDeTurmas(/** @type {any} */ (montarRetrato(fonteDoUniverso(ucs))), { preferencias });
const uc = (/** @type {string} */ nome, /** @type {any[]} */ turmas, tipo = 'TP') => ({ slug: nome, nome, tabelas: [{ tipo, turmas }] });
const MANHA = { janelasPreferidas: [{ inicio: '08:00', fim: '13:00' }] };

test('27: uma turma «Sem vagas» perde para uma com vagas, mesmo quando as preferências a preferiam', () => {
    const p = propor([uc('Alfa', [
        { codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', disabled: true },
        { codigo: 'TP2', prof: 'B', horario: 'Seg 15h-17h' }
    ])], MANHA);
    assert.equal(p.estado, 'ok');
    assert.equal(p.escolhas[0].codigo, 'TP2');
});

test('27: fica a «Sem vagas» quando a outra se sobrepõe, e o motivo di-lo', () => {
    const p = propor([
        uc('Alfa', [{ codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', disabled: true }, { codigo: 'TP2', prof: 'B', horario: 'Ter 09h-11h' }]),
        uc('Beta', [{ codigo: 'TP1', prof: 'C', horario: 'Ter 10h-12h' }])
    ]);
    assert.equal(p.estado, 'ok');
    const alfa = p.escolhas.find(e => e.uc === 'Alfa');
    assert.equal(alfa?.codigo, 'TP1');
    assert.match(alfa?.motivos.join('; ') ?? '', /sem vagas: as outras sobrepõem-se/);
});

test('27: com a escolha entre duas «Sem vagas», as preferências voltam a decidir; uma escolha com vagas não diz «sem vagas»', () => {
    const p = propor([uc('Alfa', [
        { codigo: 'TP1', prof: 'A', horario: 'Seg 15h-17h', disabled: true },
        { codigo: 'TP2', prof: 'B', horario: 'Seg 09h-11h', disabled: true }
    ])], MANHA);
    assert.equal(p.escolhas[0].codigo, 'TP2');
    const q = propor([uc('Alfa', [{ codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h' }])]);
    assert.doesNotMatch(q.escolhas[0].motivos.join('; '), /sem vagas/);
});

test('27: antes da abertura (sem a coluna «Inscrever») as vagas não pesam: as preferências decidem como antes', () => {
    const ucs = [uc('Alfa', [
        { codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', disabled: true },
        { codigo: 'TP2', prof: 'B', horario: 'Seg 15h-17h' }
    ])];
    const fonte = fonteDoUniverso(ucs);
    const semColuna = { ...fonte, paginas: fonte.paginas.map(p => ({ ...p, html: p.html.replace(/<th>Inscrever<\/th>/g, '').replace(/<td>(<span class="remember">Sem vagas<\/span>|<input type="checkbox" name="inscrever"[^>]*>)<\/td>/g, '') })) };
    const retrato = montarRetrato(semColuna);
    assert.ok(retrato.ucs[0].turmas.every(t => t.estado === 'sem-coluna'));
    const p = propostaDeTurmas(/** @type {any} */ (retrato), { preferencias: MANHA });
    assert.equal(p.escolhas[0].codigo, 'TP1');
    assert.doesNotMatch(p.escolhas[0].motivos.join('; '), /sem vagas/);
});

test('27 (propriedade, 150 universos): uma escolha «Sem vagas» nunca tem uma alternativa com vagas que caiba', () => {
    let semVagas = 0;
    for (let seed = 1; seed <= 150; seed++) {
        const p = propostaDeTurmas(/** @type {any} */ (montarRetrato(fonteDoUniverso(gerarUniverso(seed)))));
        if (p.estado !== 'ok') continue;
        for (const e of p.escolhas.filter(x => x.estado === 'sem-vagas')) {
            semVagas++;
            assert.ok(!e.alternativas.some(a => a.estado !== 'sem-vagas'), `seed ${seed}: ${e.uc} ${e.codigo} tinha ${e.alternativas.map(a => `${a.codigo}/${a.estado}`).join(', ')}`);
        }
    }
    assert.ok(semVagas < 106, `${semVagas} escolhas «Sem vagas»`);
});
