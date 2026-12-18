'use strict';
// R526 (item 1): depois da primeira proposta, o aluno escolhe da lista dos docentes lidos quem prefere e quem evita, e o iA volta a propor.
// O núcleo escreve os docentes das UCs da proposta («DOCENTE nome», que a CLI lê) e aceita `--docentes preferir=A|B;evitar=C`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto } = require('../src/autopiloto');
const { lerDocentesDoPasso, juntarDocentes } = require('../src/preferenciasSimples');

const uc = (/** @type {string} */ nome, /** @type {any[]} */ turmas) => ({ slug: nome, nome, tabelas: [{ tipo: 'TP', turmas }] });
const retrato = montarRetrato(fonteDoUniverso([
    uc('Alfa', [{ codigo: 'TP1', prof: 'Ana Costa', horario: 'Seg 09h-11h' }, { codigo: 'TP2', prof: 'Rui Lopes', horario: 'Ter 09h-11h' }]),
    uc('Beta', [{ codigo: 'TP1', prof: 'Eva Dias', horario: 'Qua 09h-11h' }])
]));

test('526: as linhas da proposta acabam com os docentes das UCs propostas, um por linha, por ordem alfabética', () => {
    const p = propostaDeTurmas(/** @type {any} */ (retrato), { ucs: [retrato.ucs[0].codigo] });
    const linhas = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'ok', proposta: p, retrato, caminho: 'x', lidoEm: '' }));
    assert.deepEqual(linhas.filter(l => l.startsWith('DOCENTE ')), ['DOCENTE Ana Costa', 'DOCENTE Rui Lopes'], 'só os da UC proposta');
});

test('526: --docentes lê-se, recusa o que vem mal e muda a escolha', () => {
    assert.deepEqual(lerDocentesDoPasso('preferir=Rui Lopes;evitar=Ana Costa|Eva Dias'), { preferidos: ['Rui Lopes'], evitar: ['Ana Costa', 'Eva Dias'] });
    assert.deepEqual(lerDocentesDoPasso('preferir=;evitar='), { preferidos: [], evitar: [] });
    assert.throws(() => lerDocentesDoPasso('preferir=A;evitar=A'), /nas duas listas/);
    assert.throws(() => lerDocentesDoPasso('gostar=A'), /docentes/);
    const antes = propostaDeTurmas(/** @type {any} */ (retrato), { ucs: [retrato.ucs[0].codigo] });
    assert.equal(antes.escolhas[0].codigo, 'TP1');
    const prefs = juntarDocentes({ diasLivres: [] }, lerDocentesDoPasso('preferir=;evitar=Ana Costa'));
    const depois = propostaDeTurmas(/** @type {any} */ (retrato), { ucs: [retrato.ucs[0].codigo], preferencias: prefs });
    assert.equal(depois.escolhas[0].codigo, 'TP2');
    assert.deepEqual(juntarDocentes({ docentes: { evitar: ['X'] } }, { preferidos: [], evitar: [] }).docentes, undefined, 'listas vazias tiram os docentes do config');
});
