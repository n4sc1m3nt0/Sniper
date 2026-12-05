'use strict';
// I5a-3 (D207): as datas de abertura por UC entram na proposta (config) e no diff do assistente, com o mesmo «sim» (D205).
// Regra: só se escreve dia e hora numa UC quando as UCs da proposta abrem em momentos diferentes; com um só momento (ou nenhum) a config fica como estava.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { propostaDeTurmas } = require('../src/proposta');
const { diffDeConfig, aplicarProposta } = require('../src/aplicarProposta');
const { linhasDoAssistente, linhasDoDiff } = require('../src/assistente');
const { validarConfig, momentosPorUC } = require('../src/config');

const min = (dia, hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000;
const ev = (dia, de, ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (codigo, eventos) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos });
const quando = (dia, hora) => ({ dia, hora });
const uc = (codigo, nome, dia, inicio) => ({ codigo, nome, regime: 'S2', inicio, fim: inicio ? quando('2027-03-30', '10:00') : null, pagina: true, turmas: [turma('TP1', [ev(dia, '09:00', '11:00')])] });
const retrato = ucs => ({ ucs, datas: {}, avisos: [] });
const ucsDe = (/** @type {{ config: { unidadesCurriculares: any[] } | null }} */ p) => { assert.ok(p.config); return p.config.unidadesCurriculares; };
const A = quando('2027-02-15', '11:00');
const B = quando('2027-02-16', '14:30');

test('UCs que abrem em momentos diferentes: cada UC leva o seu dia e a sua hora na config', () => {
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, B)]));
    assert.equal(p.estado, 'ok');
    assert.deepEqual(ucsDe(p), [
        { nome: 'Alfa', opcoes: ['TP1'], diaExecucao: '2027-02-15', horaExecucao: '11:00' },
        { nome: 'Beta', opcoes: ['TP1'], diaExecucao: '2027-02-16', horaExecucao: '14:30' }
    ]);
});

test('a config com datas por UC passa o validarConfig e o momentosPorUC devolve-as', () => {
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, B)]));
    const config = { diaExecucao: '2027-01-01', horaExecucao: '09:00', unidadesCurriculares: ucsDe(p) };
    validarConfig(config);
    assert.deepEqual(momentosPorUC(config).map(m => [m.nome, m.dia, m.hora, m.propria]), [['Alfa', '2027-02-15', '11:00', true], ['Beta', '2027-02-16', '14:30', true]]);
});

test('o mesmo momento em todas as UCs: a config fica sem datas por UC (herdam o par global)', () => {
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, A)]));
    assert.deepEqual(ucsDe(p), [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'Beta', opcoes: ['TP1'] }]);
});

test('uma UC sem data na lista não leva campos e herda o par global; as outras levam os seus', () => {
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, B), uc('3', 'Gama', 16, null)]));
    const porNome = Object.fromEntries(ucsDe(p).map(u => [u.nome, u]));
    assert.equal(porNome.Gama.diaExecucao, undefined);
    assert.equal(porNome.Gama.horaExecucao, undefined);
    assert.equal(porNome.Alfa.diaExecucao, '2027-02-15');
    assert.equal(porNome.Beta.horaExecucao, '14:30');
});

test('só contam as UCs da proposta: uma UC de fora com outro momento não força datas nas restantes', () => {
    const r = retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, A), uc('3', 'Gama', 16, B)]);
    const p = propostaDeTurmas(r, { ucs: ['1', '2'] });
    assert.deepEqual(ucsDe(p), [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'Beta', opcoes: ['TP1'] }]);
});

test('proposta recusada não traz config nem datas', () => {
    const r = retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 14, B)]);
    assert.equal(propostaDeTurmas(r).config, null);
});

test('diff: uma data nova ou perdida aparece como alteração, com o momento em texto', () => {
    const sem = { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }] };
    const com = { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'], diaExecucao: '2027-02-15', horaExecucao: '11:00' }] };
    const nova = diffDeConfig(sem, com);
    assert.equal(nova.igual, false);
    assert.deepEqual(nova.alteradas, [{ uc: 'Alfa', de: 'TP1', para: 'TP1 · abre 2027-02-15 11:00' }]);
    const perdida = diffDeConfig(com, sem);
    assert.deepEqual(perdida.alteradas, [{ uc: 'Alfa', de: 'TP1 · abre 2027-02-15 11:00', para: 'TP1' }]);
    assert.equal(diffDeConfig(com, com).igual, true);
});

test('diff: com só o dia ou só a hora diz o que há e não inventa o resto', () => {
    const so = (extra) => ({ unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'], ...extra }] });
    assert.equal(diffDeConfig(so({}), so({ diaExecucao: '2027-02-15' })).alteradas[0].para, 'TP1 · abre 2027-02-15');
    assert.equal(diffDeConfig(so({}), so({ horaExecucao: '11:00' })).alteradas[0].para, 'TP1 · abre 11:00');
});

test('as linhas do assistente dizem quando abre cada UC, e só quando há datas por UC', () => {
    const com = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, B)]));
    const linhas = linhasDoAssistente({ estado: 'ok', lidoEm: 'x', retrato: null, proposta: com, caminho: 'config.proposto.json' });
    assert.ok(linhas.includes('Abre Alfa: 2027-02-15 11:00'), linhas.join('\n'));
    assert.ok(linhas.includes('Abre Beta: 2027-02-16 14:30'), linhas.join('\n'));
    const sem = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, A)]));
    const linhasSem = linhasDoAssistente({ estado: 'ok', lidoEm: 'x', retrato: null, proposta: sem, caminho: 'config.proposto.json' });
    assert.ok(!linhasSem.some(l => l.startsWith('Abre ')));
});

test('o diff em linhas para a CLI leva o momento, numa só linha', () => {
    const diff = diffDeConfig({ unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }] }, { unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'], diaExecucao: '2027-02-15', horaExecucao: '11:00' }] });
    assert.deepEqual(linhasDoDiff(diff), ['DIFF ~ Alfa: TP1 -> TP1 · abre 2027-02-15 11:00']);
});

test('o «sim» escreve as datas por UC no config.json, com cópia da versão anterior, e o resto do ficheiro fica', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-i5a3-'));
    const caminho = path.join(dir, 'config.json');
    const antes = { diaExecucao: '2027-02-15', horaExecucao: '11:00', notificacao: { ativa: false }, unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'Beta', opcoes: ['TP1'] }] };
    fs.writeFileSync(caminho, `${JSON.stringify(antes, null, 2)}\n`);
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, B)]));
    const sem = aplicarProposta(p, { caminho, pastaDeCopias: path.join(dir, 'copias'), sim: false });
    assert.equal(sem.escrito, false);
    assert.deepEqual(JSON.parse(fs.readFileSync(caminho, 'utf8')), antes);
    const r = aplicarProposta(p, { caminho, pastaDeCopias: path.join(dir, 'copias'), sim: true, agora: new Date('2026-12-05T12:00:00Z') });
    assert.equal(r.escrito, true, JSON.stringify(r));
    const depois = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    assert.deepEqual(depois.unidadesCurriculares.map(u => [u.nome, u.diaExecucao, u.horaExecucao]), [['Alfa', '2027-02-15', '11:00'], ['Beta', '2027-02-16', '14:30']]);
    assert.deepEqual([depois.diaExecucao, depois.horaExecucao, depois.notificacao], ['2027-02-15', '11:00', { ativa: false }]);
    assert.ok(r.copia);
    assert.deepEqual(JSON.parse(fs.readFileSync(String(r.copia), 'utf8')), antes);
});

// Contrato contra a lista real (regra 3): as UCs reais com data têm todas o mesmo par, por isso a proposta não mete datas por UC.
test('fixtures reais: a lista tem um só momento, por isso a proposta não acrescenta datas às UCs', () => {
    const DIR = path.join(__dirname, 'fixtures', 'real');
    const ler = (/** @type {string} */ nome) => fs.readFileSync(path.join(DIR, nome), 'utf8');
    const { montarRetrato } = require('../src/retrato');
    const real = montarRetrato({
        listaHtml: ler('lista.html'),
        paginas: fs.readdirSync(DIR).filter(f => /^\d\d-.*\.html$/.test(f)).sort().map(f => ({ html: ler(f), feed: JSON.parse(ler(f.replace('.html', '-feed.json'))) }))
    });
    const p = propostaDeTurmas(real, { ucs: ['01000068', '01000079'] });
    assert.equal(p.estado, 'ok');
    assert.ok(ucsDe(p).every(u => u.diaExecucao === undefined && u.horaExecucao === undefined));
});
