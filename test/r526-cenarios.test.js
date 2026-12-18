'use strict';
// R526 (item 2): além da proposta, até três cenários com outro compromisso (manhãs livres, tardes livres, mais vagas, menos buracos).
// Só os que mudam alguma turma e não trazem mais sobreposições. O `--cenario id` volta a propor com esse compromisso.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fonteDoUniverso } = require('../mock/universo');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');
const { cenariosDaProposta, preferenciasDoCenario, opcoesDoCenario, linhasDosCenarios, CENARIOS } = require('../src/cenarios');

const uc = (/** @type {string} */ nome, /** @type {any[]} */ turmas) => ({ slug: nome, nome, tabelas: [{ tipo: 'TP', turmas }] });
const retrato = montarRetrato(fonteDoUniverso([
    uc('Alfa', [{ codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', vagas: 2 }, { codigo: 'TP2', prof: 'B', horario: 'Seg 15h-17h', vagas: 30 }]),
    uc('Beta', [{ codigo: 'TP1', prof: 'C', horario: 'Ter 10h-12h' }])
]));

test('526: os cenários: só os que mudam turmas, cada um diferente dos outros, com o que muda', () => {
    const base = propostaDeTurmas(/** @type {any} */ (retrato));
    assert.equal(base.escolhas.find(e => e.uc === 'Alfa')?.codigo, 'TP2', 'a base desempata pelas vagas');
    const c = cenariosDaProposta(/** @type {any} */ (retrato), base, {});
    const ids = c.map(x => x.id);
    assert.ok(ids.includes('tardes-livres'), `tardes livres muda Alfa para TP1: ${ids}`);
    assert.ok(!ids.includes('mais-vagas'), 'mais vagas é igual à base: fica de fora');
    const t = c.find(x => x.id === 'tardes-livres');
    assert.deepEqual(t?.diferencas, [{ uc: 'Alfa', tipo: 'TP', de: 'TP2', para: 'TP1' }]);
    assert.ok(c.length <= 3);
    assert.deepEqual(linhasDosCenarios(c), ['CENARIO tardes-livres Tardes livres | Alfa TP: TP2 -> TP1']);
});

test('526: preferenciasDoCenario e opcoesDoCenario; id desconhecido recusa', () => {
    assert.deepEqual(preferenciasDoCenario('manhas-livres', { diasLivres: ['sex'] }).janelasPreferidas, [{ inicio: '13:00', fim: '20:00' }]);
    assert.equal(preferenciasDoCenario('manhas-livres', { diasLivres: ['sex'] }).diasLivres[0], 'sex', 'mantém o resto');
    assert.equal(preferenciasDoCenario('menos-buracos', {}).buracoMaximo, 0);
    assert.deepEqual(opcoesDoCenario('mais-vagas'), { pesoDaOrdem: 1000 });
    assert.deepEqual(opcoesDoCenario('tardes-livres'), {});
    assert.throws(() => preferenciasDoCenario('xpto', {}), /cenário/);
    assert.deepEqual(CENARIOS.map(c => c.id), ['manhas-livres', 'tardes-livres', 'mais-vagas', 'menos-buracos']);
});

test('526: mais vagas: com o peso da ordem, ganha a turma com mais vagas mesmo contra as preferências', () => {
    const prefs = { janelasPreferidas: [{ inicio: '08:00', fim: '13:00' }] };
    const base = propostaDeTurmas(/** @type {any} */ (retrato), { preferencias: prefs });
    assert.equal(base.escolhas.find(e => e.uc === 'Alfa')?.codigo, 'TP1');
    const vagas = propostaDeTurmas(/** @type {any} */ (retrato), { preferencias: prefs, ...opcoesDoCenario('mais-vagas') });
    assert.equal(vagas.escolhas.find(e => e.uc === 'Alfa')?.codigo, 'TP2');
    const c = cenariosDaProposta(/** @type {any} */ (retrato), base, { preferencias: prefs });
    assert.deepEqual(c.map(x => x.id), ['manhas-livres'], 'mais vagas dá o mesmo que manhãs livres: não se repete');
});

test('526: prepararProposta devolve os cenários e as linhas levam-nos; com --cenario, a proposta usa-o e diz qual', async () => {
    const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
    const { prepararProposta, linhasDoAutopiloto } = require('../src/autopiloto');
    const fonte = (/** @type {any[]} */ u) => { const f = fonteDoUniverso(u); return { lista: async () => f.listaHtml, pagina: async (/** @type {any} */ x) => f.paginas[x.posicao - 1] }; };
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r526c-'));
    const universo = [uc('Alfa', [{ codigo: 'TP1', prof: 'A', horario: 'Seg 09h-11h', vagas: 2 }, { codigo: 'TP2', prof: 'B', horario: 'Seg 15h-17h', vagas: 30 }])];
    const base = { fonte: fonte(universo), pasta, agendadorAtivo: () => ({ ativo: false }), agora: () => new Date('2026-12-17T12:00:00Z'), preferencias: {} };
    const r = await prepararProposta(/** @type {any} */ (base));
    assert.ok(linhasDoAutopiloto(/** @type {any} */ (r)).some(l => l.startsWith('CENARIO tardes-livres ')));
    const c = await prepararProposta(/** @type {any} */ ({ ...base, fonte: fonte(universo), cenario: 'tardes-livres' }));
    assert.equal(c.proposta?.escolhas[0].codigo, 'TP1');
    const linhas = linhasDoAutopiloto(/** @type {any} */ (c));
    assert.ok(linhas.includes('Cenário: Tardes livres.'));
    assert.ok(!linhas.some(l => l.startsWith('CENARIO ')));
});

test('526: um cenário com mais sobreposições, ou que falha, fica de fora', () => {
    const base = { estado: 'ok', sobreposicoes: [], escolhas: [{ uc: 'Alfa', tipo: 'TP', codigo: 'TP1' }] };
    /** @type {any} */
    const propor = (/** @type {any} */ _r, /** @type {any} */ o) => {
        if (o.pesoDaOrdem) throw new Error('falhou');
        return { estado: 'ok', sobreposicoes: o.preferencias.buracoMaximo === 0 ? [] : [{}], escolhas: [{ uc: 'Alfa', tipo: 'TP', codigo: o.preferencias.buracoMaximo === 0 ? 'TP3' : 'TP2' }] };
    };
    assert.deepEqual(cenariosDaProposta({}, base, { preferencias: {} }, propor).map(c => c.id), ['menos-buracos']);
});
