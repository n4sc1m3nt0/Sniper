'use strict';
// Beta D4 (decisão 21 da R440, U5): quando a lista não traz a data das inscrições, o aluno escreve a hora H na CLI e ela é gravada com o
// «sim» da proposta (`--aplicar --hora-h "AAAA-MM-DD HH:MM"`). O núcleo valida outra vez (falha fechado); quando a lista a traz, a lista ganha.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { lerHoraHManual } = require('../src/horaHManual');
const { aplicarPropostaEscrita } = require('../src/autopiloto');
const { horaHDosArgumentos } = require('../src/autopiloto-cli');

const AGORA = new Date('2027-01-20T12:00:00');
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-d4-'));
const UC = { nome: 'Física', codigo: '01000080', opcoes: ['TP1'] };
function comProposta(config) {
    const dir = pasta();
    fs.writeFileSync(path.join(dir, 'config.proposto.json'), JSON.stringify(config));
    return { dir, destino: path.join(dir, 'destino.json'), copias: path.join(dir, 'copias') };
}
const lerDestino = f => JSON.parse(fs.readFileSync(f, 'utf8'));

test('D4: lê «AAAA-MM-DD HH:MM» (com espaços à volta) para o par do config', () => {
    assert.deepEqual(lerHoraHManual(' 2027-02-03 10:00 ', AGORA), { diaExecucao: '2027-02-03', horaExecucao: '10:00' });
    assert.deepEqual(lerHoraHManual('2027-02-03 9:05', AGORA), { diaExecucao: '2027-02-03', horaExecucao: '09:05' });
});

test('D4: recusa, com a razão, o formato errado, datas que não existem, horas impossíveis e o passado', () => {
    assert.throws(() => lerHoraHManual('03-02-2027 10:00', AGORA), /AAAA-MM-DD HH:MM/);
    assert.throws(() => lerHoraHManual('2027-02-03', AGORA), /AAAA-MM-DD HH:MM/);
    assert.throws(() => lerHoraHManual('2027-02-30 10:00', AGORA), /não existe/);
    assert.throws(() => lerHoraHManual('2027-02-03 24:00', AGORA), /hora/);
    assert.throws(() => lerHoraHManual('2027-02-03 10:60', AGORA), /hora/);
    assert.throws(() => lerHoraHManual('2027-01-20 11:59', AGORA), /já passou/);
    assert.deepEqual(lerHoraHManual('2027-01-20 12:01', AGORA), { diaExecucao: '2027-01-20', horaExecucao: '12:01' });
});

test('D4: o autopiloto lê --hora-h (com espaço ou =), sem a opção não há nada, e uma resposta má pára antes de escrever', () => {
    assert.equal(horaHDosArgumentos(['--aplicar'], AGORA), undefined);
    assert.deepEqual(horaHDosArgumentos(['--aplicar', '--hora-h', '2027-02-03 10:00'], AGORA), { diaExecucao: '2027-02-03', horaExecucao: '10:00' });
    assert.deepEqual(horaHDosArgumentos(['--aplicar', '--hora-h=2027-02-03 10:00'], AGORA), { diaExecucao: '2027-02-03', horaExecucao: '10:00' });
    assert.throws(() => horaHDosArgumentos(['--aplicar', '--hora-h'], AGORA), /--hora-h/);
    assert.throws(() => horaHDosArgumentos(['--aplicar', '--hora-h', '--outra'], AGORA), /--hora-h/);
});

test('D4: com a hora H escrita e a proposta sem data, o «sim» escreve-a no config e diz qual', () => {
    const { dir, destino, copias } = comProposta({ unidadesCurriculares: [UC] });
    const r = aplicarPropostaEscrita({ pasta: dir, caminho: destino, pastaDeCopias: copias, horaH: { diaExecucao: '2027-02-03', horaExecucao: '10:00' } });
    assert.equal(r.escrito, true);
    assert.match(r.linhas.join('\n'), /Hora H escrita: 2027-02-03 10:00/);
    const c = lerDestino(destino);
    assert.equal(c.diaExecucao, '2027-02-03');
    assert.equal(c.horaExecucao, '10:00');
});

test('D4: só a hora H a mudar também se escreve (a proposta igual ao config deixa de ser «sem alterações»)', () => {
    const { dir, destino, copias } = comProposta({ unidadesCurriculares: [UC] });
    fs.writeFileSync(destino, JSON.stringify({ unidadesCurriculares: [UC] }));
    assert.equal(aplicarPropostaEscrita({ pasta: dir, caminho: destino, pastaDeCopias: copias }).escrito, false);
    const r = aplicarPropostaEscrita({ pasta: dir, caminho: destino, pastaDeCopias: copias, horaH: { diaExecucao: '2027-02-03', horaExecucao: '10:00' } });
    assert.equal(r.escrito, true);
    assert.equal(lerDestino(destino).diaExecucao, '2027-02-03');
});

test('D4: quando a lista traz a hora H (global ou por UC), a lista ganha e diz que a escrita não contou', () => {
    for (const config of [
        { diaExecucao: '2027-02-05', horaExecucao: '09:00', unidadesCurriculares: [UC] },
        { unidadesCurriculares: [{ ...UC, diaExecucao: '2027-02-05', horaExecucao: '09:00' }] }
    ]) {
        const { dir, destino, copias } = comProposta(config);
        const r = aplicarPropostaEscrita({ pasta: dir, caminho: destino, pastaDeCopias: copias, horaH: { diaExecucao: '2027-02-03', horaExecucao: '10:00' } });
        assert.equal(r.escrito, true);
        assert.match(r.linhas.join('\n'), /a lista já diz quando abrem/i);
        const c = lerDestino(destino);
        assert.notEqual(c.diaExecucao, '2027-02-03');
    }
});

test('D4: sem a hora H escrita nada muda (o que o config já tinha fica)', () => {
    const { dir, destino, copias } = comProposta({ unidadesCurriculares: [UC] });
    fs.writeFileSync(destino, JSON.stringify({ diaExecucao: '2027-03-01', horaExecucao: '08:00', unidadesCurriculares: [] }));
    const r = aplicarPropostaEscrita({ pasta: dir, caminho: destino, pastaDeCopias: copias });
    assert.equal(r.escrito, true);
    assert.doesNotMatch(r.linhas.join('\n'), /Hora H/);
    assert.equal(lerDestino(destino).diaExecucao, '2027-03-01');
});
