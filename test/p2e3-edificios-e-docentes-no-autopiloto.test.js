'use strict';
// P2e-3 (C3.11): o que a P2e-1 (mudança de edifício) e a P2e-2b (docentes) calculam chega ao texto do autopiloto e ao `otimizar`:
// - edifício: linhas «Horário: mudança de edifício …» e, sem edifício no título, «Horário: Aviso: …» (motivosDoHorario);
// - docentes: nos motivos de cada turma («docente a evitar», «sem docente preferido»), sem o nome do docente (D299).
const test = require('node:test');
const assert = require('node:assert/strict');
const { propostaDeTurmas } = require('../src/proposta');
const { linhasDoAutopiloto } = require('../src/autopiloto');
const { sugerirOpcoes } = require('../src/otimizar');

const texto = (m) => new Date(m * 60000).toISOString().slice(0, 16).replace('T', ' ');
function ev(de, ate, titulo) {
    const inicio = Date.UTC(2027, 1, 15, ...de.split(':').map(Number)) / 60000;
    const fim = Date.UTC(2027, 1, 15, ...ate.split(':').map(Number)) / 60000;
    return { id: 'x', uc: 'alfa', turma: 'TP1', titulo, inicio, fim, inicioStr: texto(inicio), fimStr: texto(fim) };
}
const aulas = (t1, t2) => [ev('09:00', '10:00', t1), ev('10:15', '11:15', t2)];
const retratoCom = (eventos, docentes = ['Ana Teste']) => /** @type {any} */ ({ ucs: [{ codigo: '1', nome: 'Alfa', pagina: true, turmas: [{ codigo: 'TP1', horario: 'seg', vagas: 5, estado: null, eventos, docentes }] }] });
const linhasDe = (retrato, preferencias) => linhasDoAutopiloto({ estado: 'ok', lidoEm: '', retrato: null, proposta: propostaDeTurmas(retrato, { preferencias }), caminho: 'x.json' });

test('autopiloto: a mudança de edifício aparece numa linha «Horário:»', () => {
    const eventos = aulas('Alfa TP1(DEI - C5.4)', 'Alfa TP1(DQ - 2.1)');
    const l = linhasDe(retratoCom(eventos), { mudancaEdificioMax: 30 }).filter(x => x.startsWith('Horário: '));
    assert.equal(l.length, 1);
    assert.match(l[0], /mudança de edifício DEI → DQ/);
    assert.ok(!linhasDe(retratoCom(eventos), {}).some(x => x.startsWith('Horário: ')), 'sem a preferência nada aparece');
});

test('autopiloto: um título sem edifício vem como «Horário: Aviso: …», nunca se adivinha', () => {
    const l = linhasDe(retratoCom(aulas('Alfa TP1', 'Alfa TP1')), { mudancaEdificioMax: 30 }).filter(x => x.startsWith('Horário: '));
    assert.ok(l.length >= 1);
    assert.ok(l.every(x => /^Horário: Aviso: aula sem edifício/.test(x)));
});

test('autopiloto: os motivos de docentes ficam na linha da turma e sem o nome', () => {
    const eventos = aulas('Alfa TP1(DEI - C5.4)', 'Alfa TP1(DEI - C5.4)');
    const evitar = linhasDe(retratoCom(eventos), { docentes: { evitar: ['ana teste'] } }).join('\n');
    assert.match(evitar, /Alfa TP: TP1 .*docente a evitar/);
    const preferido = linhasDe(retratoCom(eventos), { docentes: { preferidos: ['Rui Prova'] } }).join('\n');
    assert.match(preferido, /sem docente preferido/);
    assert.ok(!/ana|rui/i.test(evitar + preferido), 'nenhum nome no texto');
    assert.ok(!/docente/.test(linhasDe(retratoCom(eventos), {}).join('\n')), 'sem a preferência nada aparece');
});

test('otimizar: os motivos de docentes e de edifício chegam à sugestão', () => {
    const cursos = [{ nome: 'Alfa', opcoes: [{ codigo: 'TP1', eventos: aulas('Alfa TP1(DEI - C5.4)', 'Alfa TP1(DQ - 2.1)'), docentes: ['Ana Teste'] }] }];
    const s = sugerirOpcoes(cursos, [], { mudancaEdificioMax: 30, docentes: { evitar: ['Ana Teste'] } });
    assert.ok(s.opcoes[0].motivos.includes('docente a evitar'));
    assert.match(String(s.motivosDoHorario?.[0]), /mudança de edifício/);
});
