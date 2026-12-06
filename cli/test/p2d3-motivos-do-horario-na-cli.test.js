// P2d-3 (C3.11): as linhas «Horário: …» que o assistente do núcleo escreve (P2d-2) chegam à CLI como texto da proposta, na ordem, sem se perderem
// nem se confundirem com o diff ou com a linha de «proposta escrita».
import test from 'node:test';
import assert from 'node:assert/strict';
import { resumoDaProposta } from '../src/assistente.js';

const LINHAS = [
    'PROPOSTA',
    'Alfa TP: TP1  (seg 09:00; vagas 5)  sem custos',
    'Horário: buraco de 180 min na seg 10:00–13:00',
    'Horário: dia com mais de 4 h de aulas (seg)',
    'Proposta escrita em config.proposto.json. O config.json não foi alterado.'
];

test('as linhas «Horário:» ficam no texto da proposta, depois das turmas e antes do fim', () => {
    const r = resumoDaProposta(LINHAS);
    const h = r.linhas.filter(l => l.startsWith('Horário: '));
    assert.equal(h.length, 2);
    assert.ok(r.linhas.indexOf(h[0]) > 0 && r.linhas.indexOf(h[1]) < r.linhas.length - 1);
    assert.equal(r.escrita, true);
    assert.equal(r.diff, null);
});

test('sem a linha «PROPOSTA» não se inventa nada, nem os motivos', () => {
    assert.deepEqual(resumoDaProposta(LINHAS.slice(1)).linhas, []);
});
