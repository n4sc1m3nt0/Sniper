'use strict';
// P2d-2 (C3.11): os motivos dos custos do conjunto (`motivosDoHorario`, P2d-1) chegam à proposta, ao texto do autopiloto e ao `otimizar`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto } = require('../src/autopiloto');
const { sugerirOpcoes } = require('../src/otimizar');

const texto = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' ');
function ev(de, ate) {
    const inicio = Date.UTC(2027, 1, 15, ...de.split(':').map(Number)) / 60000;
    const fim = Date.UTC(2027, 1, 15, ...ate.split(':').map(Number)) / 60000;
    return { id: 'x', uc: 'alfa', turma: 'TP1', titulo: 'Alfa (TP1) Docente', inicio, fim, inicioStr: texto(inicio), fimStr: texto(fim) };
}
const cursos = [{ nome: 'Alfa', opcoes: [{ codigo: 'TP1', eventos: [ev('09:00', '10:00'), ev('14:00', '15:00')] }] }];
const retrato = /** @type {any} */ ({ ucs: [{ codigo: '1', nome: 'Alfa', pagina: true, turmas: [{ codigo: 'TP1', horario: 'seg', vagas: 5, estado: null, eventos: cursos[0].opcoes[0].eventos }] }] });

test('otimizar: sugerirOpcoes devolve os motivos do horário e só quando pesam', () => {
    assert.equal(sugerirOpcoes(cursos, [], { buracoMaximo: 60 }).motivosDoHorario?.length, 1);
    assert.ok(!('motivosDoHorario' in sugerirOpcoes(cursos, [], {})));
});

test('proposta: traz `motivosDoHorario` quando algum custo pesa, e nada quando não pesa', () => {
    const com = propostaDeTurmas(retrato, { preferencias: { buracoMaximo: 60 } });
    assert.equal(com.estado, 'ok');
    assert.equal(com.motivosDoHorario?.length, 1);
    assert.match(com.motivosDoHorario?.[0], /buraco/);
    assert.ok(!('motivosDoHorario' in propostaDeTurmas(retrato, {})));
});

test('autopiloto: uma linha «Horário:» por motivo, antes do fim; sem custos não aparece', () => {
    const p = propostaDeTurmas(retrato, { preferencias: { buracoMaximo: 60 } });
    const linhas = linhasDoAutopiloto({ estado: 'ok', lidoEm: '', retrato: null, proposta: p, caminho: 'x.json' });
    const l = linhas.filter(x => x.startsWith('Horário: '));
    assert.equal(l.length, 1);
    assert.match(l[0], /buraco/);
    const sem = linhasDoAutopiloto({ estado: 'ok', lidoEm: '', retrato: null, proposta: propostaDeTurmas(retrato, {}), caminho: 'x.json' });
    assert.ok(!sem.some(x => x.startsWith('Horário: ')));
});
