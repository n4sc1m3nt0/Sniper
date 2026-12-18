'use strict';
// R525 (D435, sugestão 1 aceite pelo dono): as vagas desempatam. Entre turmas igualmente boas para as preferências fica a com mais vagas, e as
// alternativas empatadas vêm pela mesma ordem; uma escolha com poucas vagas diz-se. As vagas nunca passam à frente das preferências.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto } = require('../src/autopiloto');

const propor = (/** @type {any[]} */ ucs, /** @type {any} */ preferencias = {}) => propostaDeTurmas(/** @type {any} */ (montarRetrato(fonteDoUniverso(ucs))), { preferencias });
const uc = (/** @type {string} */ nome, /** @type {any[]} */ turmas, tipo = 'TP') => ({ slug: nome, nome, tabelas: [{ tipo, turmas }] });
const MANHA = { janelasPreferidas: [{ inicio: '08:00', fim: '13:00' }] };

test('525: empate nas preferências: fica a turma com mais vagas, e as alternativas empatadas vêm por vagas', () => {
    const p = propor([uc('Alfa', [
        { codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', vagas: 3 },
        { codigo: 'TP2', prof: 'B', horario: 'Ter 09h-11h', vagas: 12 },
        { codigo: 'TP3', prof: 'C', horario: 'Qua 09h-11h', vagas: 30 }
    ])]);
    assert.equal(p.estado, 'ok');
    assert.equal(p.escolhas[0].codigo, 'TP3');
    assert.deepEqual(p.escolhas[0].alternativas.map(a => a.codigo), ['TP2', 'TP1']);
});

test('525: as preferências mandam mais do que as vagas', () => {
    const p = propor([uc('Alfa', [
        { codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', vagas: 3 },
        { codigo: 'TP2', prof: 'B', horario: 'Seg 15h-17h', vagas: 30 }
    ])], MANHA);
    assert.equal(p.escolhas[0].codigo, 'TP1');
});

test('525: uma escolha com poucas vagas (5 ou menos) avisa; com mais, não', () => {
    const linhas = (/** @type {number} */ vagas) => linhasDoAutopiloto(/** @type {any} */ ({ estado: 'ok', caminho: 'x', retrato: null, lidoEm: '', proposta: propor([uc('Alfa', [{ codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', vagas }])]) })).join('\n');
    assert.match(linhas(5), /Alfa TP: TP1 .*atenção: poucas vagas \(5\)/);
    assert.doesNotMatch(linhas(6), /poucas vagas/);
});
