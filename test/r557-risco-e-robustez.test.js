'use strict';
// R557 (D484, D485): as vagas que o iA lê passam a contar na ordem por risco, e a proposta diz quanto aguenta se as turmas esgotarem.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { comVagasVistas, ordenarUCs, linhaDaOrdem } = require('../src/ordemDasUCs');
const { robustez, linhaDaRobustez } = require('../src/robustez');
const { montarRetrato } = require('../src/retrato');
const { propostaDeTurmas } = require('../src/proposta');

const t = (/** @type {string} */ codigo, /** @type {number | null} */ vagas, estado = 'sem-coluna') => ({ codigo, vagas, estado });
const retrato = (/** @type {Record<string, any[]>} */ ucs) => /** @type {any} */ ({ ucs: Object.entries(ucs).map(([nome, turmas]) => ({ nome, turmas })) });
const vistas = (/** @type {any} */ config, /** @type {any} */ r) => comVagasVistas(config, r).unidadesCurriculares.map((/** @type {any} */ u) => u.vagasVistas);

test('557: somam-se as vagas das turmas aceites; com vários tipos, conta o mais apertado', () => {
    const config = { unidadesCurriculares: [{ nome: 'A', opcoes: ['TP1', 'TP2'] }, { nome: 'B', perfis: { TP: ['TP1'], PL: ['PL1', 'PL2'] } }] };
    const r = retrato({ A: [t('TP1', 70), t('TP2', 60), t('TP3', 9)], B: [t('TP1', 90), t('PL1', 24), t('PL2', 25)] });
    assert.deepEqual(vistas(config, r), [130, 49]);
    assert.deepEqual(ordenarUCs(comVagasVistas(config, r).unidadesCurriculares, 'escassez').map(u => u.nome), ['B', 'A']);
    assert.equal(/** @type {any} */ (config.unidadesCurriculares[0]).vagasVistas, undefined, 'não mexe no que recebe');
});

test('557: zero vagas antes da abertura não é «cheia», é «não se sabe»; e um número só não se compara com nenhum', () => {
    const config = { unidadesCurriculares: [{ nome: 'A', opcoes: ['TP1'] }, { nome: 'B', opcoes: ['TP1'] }] };
    assert.deepEqual(vistas(config, retrato({ A: [t('TP1', 0)], B: [t('TP1', 30)] })), [undefined, undefined]);
    assert.deepEqual(vistas(config, retrato({ A: [t('TP1', 0, 'sem-vagas')], B: [t('TP1', 30)] })), [0, 30]);
    assert.deepEqual(vistas(config, retrato({ A: [t('TP1', 5, 'escolhida')], B: [t('TP1', 30)] })), [undefined, 30], 'a que já tens não corre risco');
    assert.deepEqual(vistas(config, retrato({ A: [t('TP1', null)], B: [t('TP1', 30)] })), [undefined, undefined]);
});

test('557: o registo diz por que sinal se ordenou', () => assert.match(String(linhaDaOrdem([{ nome: 'A', opcoes: ['TP1'], vagasVistas: 4 }], 'escassez')), /4/));

const so = (/** @type {string[]} */ opcoes, nome = 'A') => ({ nome, opcoes });
test('557: a robustez é a de uma conta que se faz à mão', () => {
    assert.equal(robustez({ unidadesCurriculares: [so(['TP1'])] }, { esgotadas: 0 }).todas, 1);
    assert.equal(robustez({ unidadesCurriculares: [so(['TP1'])] }, { esgotadas: 1 }).todas, 0);
    const perto = (/** @type {number} */ a, /** @type {number} */ b) => assert.ok(Math.abs(a - b) < 0.03, `${a} não está perto de ${b}`);
    perto(robustez({ unidadesCurriculares: [so(['TP1'])] }).todas, 0.5);
    perto(robustez({ unidadesCurriculares: [so(['TP1', 'TP2'])] }).todas, 0.75);
    perto(robustez({ unidadesCurriculares: [so(['TP1', 'TP2']), so(['TP1'], 'B')] }).todas, 0.375);
    perto(robustez({ unidadesCurriculares: [so(['TP1']), so(['TP1'], 'B')], choques: { 'A|TP1': ['B|TP1'] } }).todas, 0);
    perto(robustez({ unidadesCurriculares: [{ nome: 'A', perfis: { TP: ['TP1'], PL: ['PL1'] } }] }).todas, 0.25);
});

test('557: é repetível, diz o ponto fraco, e conta como cheias as que já se sabe que estão', () => {
    const config = { unidadesCurriculares: [so(['TP1', 'TP2', 'TP3']), so(['TP1'], 'B')] };
    assert.deepEqual(robustez(config), robustez(config));
    assert.equal(robustez(config).fraca, 'B');
    assert.equal(robustez(config, { cheias: new Set(['B|TP1']) }).todas, 0);
    assert.match(linhaDaRobustez(robustez(config), 2), /^Resistência: se metade das turmas esgotasse ao acaso, ficavas com as 2 cadeiras em \d+% das vezes \(simulação\)\. O ponto fraco é B\.$/);
    assert.match(linhaDaRobustez(robustez({ unidadesCurriculares: [so(['TP1'])] }), 1), /com a cadeira em/);
});

test('557: com as páginas reais, guardar todas as turmas faz o plano aguentar mais', () => {
    const DIR = path.join(__dirname, 'fixtures', 'real');
    const ler = (/** @type {string} */ f) => fs.readFileSync(path.join(DIR, f), 'utf8');
    const real = montarRetrato({ listaHtml: ler('lista.html'), paginas: fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) })) });
    for (const u of real.ucs) for (const x of u.turmas) if (x.estado === 'escolhida') x.estado = 'livre'; // como se ainda não houvesse inscrições
    const p = propostaDeTurmas(real, { ucs: real.ucs.slice(0, 5).map(u => u.codigo) });
    const antes = { unidadesCurriculares: /** @type {any} */ (p.config).unidadesCurriculares.map((/** @type {any} */ u) => {
        const seguras = (/** @type {string[]} */ l) => l.filter(c => !p.escolhas.some(e => e.uc === u.nome && e.condicionais.some(x => x.codigo === c)));
        return u.opcoes ? { nome: u.nome, opcoes: seguras(u.opcoes) } : { nome: u.nome, perfis: Object.fromEntries(Object.entries(u.perfis).map(([k, l]) => [k, seguras(/** @type {string[]} */ (l))])) };
    }) };
    const [a, b] = [robustez(antes).cadeiras, robustez(p.config).cadeiras];
    assert.ok(b > a + 0.5, `antes ${a}, agora ${b}`);
});
