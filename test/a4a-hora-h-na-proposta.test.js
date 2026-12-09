'use strict';
// R338 (A4a, D315, D320; `docs/DESIGN-iA.md`, secção 10): quando todas as UCs da proposta abrem no mesmo momento, a proposta leva-o como par global
// (`diaExecucao` e `horaExecucao`), o diff di-lo («Hora H») e o «sim» escreve-o com o resto (D205). Antes (D207, I5a-3) a config ficava como estava.
// Com momentos diferentes ficam os momentos por UC e o par global não se toca; sem momento nenhum também não. Só config: nada toca no site (regras 1 e 2).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { propostaDeTurmas } = require('../src/proposta');
const { diffDeConfig, aplicarProposta } = require('../src/aplicarProposta');
const { linhasDoAutopiloto, linhasDoDiff } = require('../src/autopiloto');
const { validarConfig } = require('../src/config');

const min = (dia, hora) => Date.UTC(2026, 8, dia, +hora.slice(0, 2), +hora.slice(3, 5)) / 60000;
const ev = (dia, de, ate) => ({ inicio: min(dia, de), fim: min(dia, ate), inicioStr: `2026-09-${dia} ${de}`, fimStr: `2026-09-${dia} ${ate}`, titulo: 'X' });
const turma = (codigo, eventos) => ({ codigo, id: codigo, aulas: eventos.length, vagas: 5, estado: 'livre', horario: 'h', eventos });
const quando = (dia, hora) => ({ dia, hora });
const uc = (codigo, nome, dia, inicio) => ({ codigo, nome, regime: 'S2', inicio, fim: inicio ? quando('2027-03-30', '10:00') : null, pagina: true, turmas: [turma('TP1', [ev(dia, '09:00', '11:00')])] });
const retrato = ucs => ({ ucs, datas: {}, avisos: [] });
const A = quando('2027-02-15', '11:00');
const B = quando('2027-02-16', '14:30');
const cfg = (/** @type {{ config: any }} */ p) => { assert.ok(p.config); return p.config; };
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'a4a-'));
const escrever = (dir, obj) => { const c = path.join(dir, 'config.json'); fs.writeFileSync(c, JSON.stringify(obj)); return c; };

test('o mesmo momento em todas as UCs: a proposta leva o par global e nenhuma UC leva datas próprias', () => {
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, A)]));
    assert.equal(cfg(p).diaExecucao, '2027-02-15');
    assert.equal(cfg(p).horaExecucao, '11:00');
    assert.deepEqual(cfg(p).unidadesCurriculares, [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'Beta', opcoes: ['TP1'] }]);
    validarConfig({ ...cfg(p) });
});

test('momentos diferentes, ou nenhum: a proposta não leva par global', () => {
    const dif = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, B)]));
    assert.equal(cfg(dif).diaExecucao, undefined);
    assert.equal(cfg(dif).horaExecucao, undefined);
    const nenhum = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, null), uc('2', 'Beta', 15, null)]));
    assert.equal(cfg(nenhum).diaExecucao, undefined);
});

test('o «sim» escreve o par global e guarda o resto do config; a hora H sozinha a mudar já é uma alteração', () => {
    const dir = pasta();
    const caminho = escrever(dir, { diaExecucao: '2027-01-01', horaExecucao: '09:00', timeoutEsperaMinutos: 45, unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }, { nome: 'Beta', opcoes: ['TP1'] }] });
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, A)]));
    const r = aplicarProposta(p, { caminho, pastaDeCopias: path.join(dir, 'c'), sim: true });
    assert.equal(r.escrito, true);
    assert.deepEqual(r.diff?.horaH, { de: '2027-01-01 09:00', para: '2027-02-15 11:00' });
    const lido = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    assert.equal(lido.diaExecucao, '2027-02-15');
    assert.equal(lido.horaExecucao, '11:00');
    assert.equal(lido.timeoutEsperaMinutos, 45);
    assert.equal(aplicarProposta(p, { caminho, pastaDeCopias: path.join(dir, 'c'), sim: true }).motivo, 'sem-alteracoes');
});

test('sem «sim» nada se escreve, e sem par global na proposta o par do config fica como está', () => {
    const dir = pasta();
    const original = { diaExecucao: '2027-01-01', horaExecucao: '09:00', unidadesCurriculares: [] };
    const caminho = escrever(dir, original);
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, B)]));
    assert.equal(aplicarProposta(p, { caminho, pastaDeCopias: path.join(dir, 'c'), sim: false }).motivo, 'sem-sim');
    assert.deepEqual(JSON.parse(fs.readFileSync(caminho, 'utf8')), original);
    aplicarProposta(p, { caminho, pastaDeCopias: path.join(dir, 'c'), sim: true });
    const lido = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    assert.equal(lido.diaExecucao, '2027-01-01');
    assert.equal(lido.horaExecucao, '09:00');
});

test('um par global inválido na proposta é recusado pelo validarConfig, sem escrever', () => {
    const dir = pasta();
    const caminho = escrever(dir, { unidadesCurriculares: [] });
    const r = aplicarProposta({ config: { diaExecucao: '15/02/2027', horaExecucao: '11:00', unidadesCurriculares: [{ nome: 'Alfa', opcoes: ['TP1'] }] } }, { caminho, pastaDeCopias: path.join(dir, 'c'), sim: true });
    assert.equal(r.motivo, 'config-invalida');
    assert.deepEqual(JSON.parse(fs.readFileSync(caminho, 'utf8')), { unidadesCurriculares: [] });
});

test('o diff e as linhas do autopiloto dizem a hora H', () => {
    const d = diffDeConfig({ diaExecucao: '2027-01-01', horaExecucao: '09:00', unidadesCurriculares: [] }, { diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [] });
    assert.equal(d.igual, false);
    assert.ok(linhasDoDiff(d).includes('DIFF ~ Hora H: 2027-01-01 09:00 -> 2027-02-15 11:00'));
    const igual = diffDeConfig({ diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [] }, { diaExecucao: '2027-02-15', horaExecucao: '11:00', unidadesCurriculares: [] });
    assert.equal(igual.igual, true);
    const p = propostaDeTurmas(retrato([uc('1', 'Alfa', 14, A), uc('2', 'Beta', 15, A)]));
    const linhas = linhasDoAutopiloto(/** @type {any} */ ({ estado: 'ok', proposta: p, caminho: 'x' }));
    assert.ok(linhas.some(l => /^Hora H: 2027-02-15 11:00/.test(l)), linhas.join('\n'));
});
