// P2e-3 (C3.11): as linhas de edifício e de docentes do autopiloto do núcleo (P2e-1, P2e-2b) chegam à CLI como texto da proposta, sem se perderem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resumoDaProposta } from '../src/autopiloto.js';

const LINHAS = [
    'PROPOSTA',
    'Alfa TP: TP1  (seg 09:00; vagas 5)  1.ª opção; docente a evitar',
    'Beta T: T1  (ter 09:00; vagas 5)  1.ª opção; sem docente preferido',
    'Horário: mudança de edifício DEI → DQ (seg 10:00–10:15)',
    'Horário: Aviso: aula sem edifício no título (ter 09:00); não conta como mudança de edifício',
    'Proposta escrita em config.proposto.json. O config.json não foi alterado.'
];

test('os motivos de docentes e as linhas de edifício ficam no texto da proposta', () => {
    const { linhas } = resumoDaProposta(LINHAS);
    assert.ok(linhas.some(l => l.includes('docente a evitar')));
    assert.ok(linhas.some(l => l.includes('sem docente preferido')));
    assert.ok(linhas.some(l => l.startsWith('Horário: mudança de edifício')));
    assert.ok(linhas.some(l => l.startsWith('Horário: Aviso: aula sem edifício')));
});
