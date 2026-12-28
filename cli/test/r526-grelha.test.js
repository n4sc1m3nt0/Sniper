import { test } from 'node:test';
import assert from 'node:assert/strict';

// R526 (item 3): o núcleo escreve «AULA dia início fim fixa sigla código»; a CLI lê-as. O desenho da semana está em r560-proposta-em-grelha.test.js.
const { resumoDaProposta } = await import('../src/autopiloto.js');
const AULAS = ['AULA seg 09:00 11:00 0 AMII TP1', 'AULA ter 14:30 16:00 1 Fís PL2', 'AULA seg 10:00 12:00 0 ED T1'];

test('526: o resumo lê as aulas e não as mostra no texto', () => {
    const r = resumoDaProposta(['PROPOSTA', 'Alfa TP: TP1', ...AULAS, 'AULA xyz mal']);
    assert.deepEqual(r.aulas, [{ dia: 'seg', inicio: '09:00', fim: '11:00', fixa: false, rotulo: 'AMII TP1' }, { dia: 'ter', inicio: '14:30', fim: '16:00', fixa: true, rotulo: 'Fís PL2' }, { dia: 'seg', inicio: '10:00', fim: '12:00', fixa: false, rotulo: 'ED T1' }]);
    assert.deepEqual(r.linhas, ['Alfa TP: TP1']);
});
