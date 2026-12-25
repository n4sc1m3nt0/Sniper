'use strict';
// R541 (D466): o resultado final. Só o que está confirmado entra no horário; o que é incerto ou simulado diz-se, mas nunca aparece como aula.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { resultadoFinal, escreverIcsFinal, sigla } = require('../src/resultado');

const ev = (/** @type {string} */ dia, /** @type {string} */ de, /** @type {string} */ ate, sala = 'C5.4') => ({ inicioStr: `${dia} ${de}`, fimStr: `${dia} ${ate}`, titulo: `X(DEI - ${sala})` });
const RETRATO = { ucs: [
    { nome: 'Análise Matemática II', turmas: [{ codigo: 'TP1', eventos: [ev('2027-02-15', '09:00', '11:00'), ev('2027-02-22', '09:00', '11:00')] }, { codigo: 'TP2', eventos: [ev('2027-02-16', '14:00', '16:00')] }] },
    { nome: 'Bases de Dados', turmas: [{ codigo: 'T1', eventos: [] }, { codigo: 'PL3', eventos: [ev('2027-02-18', '11:00', '13:00')] }] }
] };
const AM = { nome: 'Análise Matemática II', opcoes: ['TP2', 'TP1'] };
const BD = { nome: 'Bases de Dados', perfis: { T: ['T1'], PL: ['PL1', 'PL3'] } };
const um = (/** @type {any} */ uc, /** @type {any} */ registo, /** @type {any} */ retrato = RETRATO) => resultadoFinal({ ucs: [uc], estado: { ucs: registo ? { [uc.nome]: registo } : {} }, retrato });

test('541: uma UC confirmada diz a turma, que escolha era, e entra na semana uma só vez, com as datas todas no calendário', () => {
    const r = um(AM, { uc: AM.nome, sucesso: true, fase: 'confirmada', turma: 'TP1' });
    assert.deepEqual(r.itens, [{ uc: AM.nome, turmas: ['TP1'], situacao: 'inscrito', detalhe: '2.ª escolha' }]);
    assert.deepEqual(r.semana, [{ dia: 'seg', inicio: '09:00', fim: '11:00', fixa: false, rotulo: 'AM II TP1' }]);
    assert.equal(r.datadas.length, 2);
    assert.equal(r.inscritas, 1);
    assert.equal(r.porCacar, 0);
});

test('541: simulada, incerta e falhada nunca dão uma aula; cada uma diz o que é', () => {
    const casos = [
        [{ simulado: true, sucesso: true, turma: 'TP1' }, 'simulado', 0],
        [{ fase: 'incerta', turma: 'TP1' }, 'por confirmar', 0],
        [{ fase: 'falhada', motivo: 'sem vagas', turma: 'TP1' }, 'sem turma', 1],
        [null, 'sem turma', 1]
    ];
    for (const [registo, situacao, porCacar] of casos) {
        const r = um(AM, registo);
        assert.equal(r.itens[0].situacao, situacao);
        assert.deepEqual(r.itens[0].turmas, [], String(situacao));
        assert.deepEqual([r.semana, r.datadas, r.inscritas, r.porCacar], [[], [], 0, porCacar], String(situacao));
    }
    assert.equal(um(AM, { fase: 'falhada', motivo: 'sem vagas' }).itens[0].detalhe, 'sem vagas');
    assert.equal(um(AM, null).itens[0].detalhe, 'ainda não foi tentada');
});

test('541: uma UC a meio mostra o que ficou e o que falta, e conta para a caça', () => {
    const r = um(BD, { parcial: true, turmas: ['PL3'], faltam: ['T'] });
    assert.deepEqual(r.itens[0], { uc: BD.nome, turmas: ['PL3'], situacao: 'a meio', detalhe: 'falta T' });
    assert.equal(r.semana.length, 1);
    assert.equal(r.porCacar, 1);
});

test('541: vários tipos dizem a escolha de cada um; uma turma sem horas conhecidas conta-se, não se inventa', () => {
    const r = um(BD, { sucesso: true, turmas: ['T1', 'PL3'] });
    assert.equal(r.itens[0].detalhe, 'T: 1.ª escolha · PL: 2.ª escolha');
    assert.equal(r.semHorario, 1);
    assert.equal(r.semana.length, 1);
    const sem = um(BD, { sucesso: true, turmas: ['T1', 'PL3'] }, null);
    assert.equal(sem.semHorario, 2);
    assert.deepEqual(sem.semana, []);
});

test('541: a sigla da UC', () => {
    assert.equal(sigla('Análise Matemática II'), 'AM II');
    assert.equal(sigla('Introdução à Programação e Resolução de Problemas'), 'IPRP');
    assert.equal(sigla('desenho'), 'dese');
});

test('541: o calendário leva só as aulas confirmadas, fica só para o dono, e sem aulas não se escreve nada', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r541-'));
    try {
        assert.equal(escreverIcsFinal([], { pasta }), null);
        assert.deepEqual(fs.readdirSync(pasta), []);
        const nome = escreverIcsFinal(um(AM, { sucesso: true, turma: 'TP1' }).datadas, { pasta });
        const texto = fs.readFileSync(path.join(pasta, String(nome)), 'utf8');
        assert.equal(texto.match(/BEGIN:VEVENT/g)?.length, 2);
        assert.match(texto, /TP1/);
        assert.doesNotMatch(texto, /TP2/);
        if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(pasta, String(nome))).mode & 0o077, 0);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
