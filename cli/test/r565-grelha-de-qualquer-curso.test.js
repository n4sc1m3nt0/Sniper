// R565 (D496): a grelha da proposta com horários que não são os de um curso de semana normal: semanas alternadas, domingo e muitas cadeiras.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resumoDaProposta } from '../src/autopiloto.js';
import { semanaEmBlocos, linhasEmGrelha } from '../src/grelha.js';

const plano = linhas => linhas.map(l => l.partes.map(p => p[0]).join('')).join('\n');
const aula = (dia, inicio, fim, rotulo) => ({ dia, inicio, fim, fixa: false, rotulo });
const DUAS = [aula('seg', '14:00', '17:00', 'QO PL1'), aula('seg', '14:00', '17:00', 'FE PL1')];

test('R565: aulas à mesma hora em semanas diferentes mostram-se juntas, com legenda, e sem o sinal de choque', () => {
    const resumo = resumoDaProposta(['PROPOSTA', 'x', 'AULA seg 14:00 17:00 0 QO PL1', 'AULA seg 14:00 17:00 0 FE PL1', 'ALTERNAM seg | QO PL1 | FE PL1', 'ALTERNAM hoje | a | b']);
    assert.deepEqual(resumo.alternam, [{ dia: 'seg', a: 'QO PL1', b: 'FE PL1' }]);
    const juntas = plano(semanaEmBlocos(DUAS, 100, 30, resumo.alternam));
    assert.match(juntas, /⇄QO PL1\/FE PL1/);
    assert.doesNotMatch(juntas, /⚠/);
    assert.match(plano(semanaEmBlocos(DUAS, 100, 30, [])), /⚠/, 'sem o núcleo o dizer, é um choque');
    assert.match(plano(semanaEmBlocos(DUAS, 100, 30, [{ dia: 'ter', a: 'QO PL1', b: 'FE PL1' }])), /⚠/, 'só vale nesse dia');
    const ecra = plano(linhasEmGrelha({ proposta: { ...resumo, aulas: DUAS }, largura: 100, espaco: 40 }));
    assert.match(ecra, /⇄ semanas alternadas/);
    const tres = [...DUAS, aula('seg', '15:00', '16:00', 'BC T1')];
    assert.match(plano(semanaEmBlocos(tres, 100, 30, resumo.alternam)), /⚠/, 'um choque de verdade ao lado continua a ver-se');
});

test('R565: a mesma turma com horas que mudam de semana para semana não choca consigo', () => {
    assert.doesNotMatch(plano(semanaEmBlocos([aula('ter', '09:00', '11:00', 'BC T1'), aula('ter', '10:00', '12:00', 'BC T1')], 100, 30)), /⚠/);
});

test('R565: o domingo aparece quando há aulas nesse dia, e só então', () => {
    assert.match(plano(semanaEmBlocos([aula('dom', '10:00', '12:00', 'DP TP1')], 110, 30)), /sábado\s+domingo[\s\S]*DP TP1/);
    assert.doesNotMatch(plano(semanaEmBlocos(DUAS, 110, 30)), /sáb|dom/);
});

test('R565: vinte cadeiras com três tipos de turma chegam inteiras ao ecrã', () => {
    const linhas = Array.from({ length: 60 }, (_, i) => [`AULA seg 08:00 09:00 0 U${i} T1`, `AULA ter 08:00 09:00 0 U${i} T1`, `AULA qua 08:00 09:00 0 U${i} T1`]).flat();
    const turmas = Array.from({ length: 60 }, (_, i) => `TURMA U${i} | Unidade ${i} | T | T1 | 30 | `);
    const texto = Array.from({ length: 180 }, (_, i) => `linha ${i}`);
    const r = resumoDaProposta(['PROPOSTA', ...texto, ...linhas, ...turmas]);
    assert.equal(r.aulas.length, 180);
    assert.equal(r.linhas.filter(l => /^linha/.test(l)).length, 180);
});
