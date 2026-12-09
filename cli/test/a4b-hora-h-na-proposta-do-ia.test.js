import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R339 (A4b, D320, D321; `docs/DESIGN-iA.md`, secção 10): o ecrã da proposta do iA mostra a hora H que a proposta leva numa linha só dela (não se perde nas «+N linhas»)
// e o diff diz o que muda nela; o «sim» é o mesmo de sempre. O `resumoDaProposta` tira a linha «Hora H: …» do texto das turmas. Só falsos: nada lê o `.env` nem toca no site.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAutopiloto } = await import('../src/ecra-autopiloto.js');
const { resumoDaProposta } = await import('../src/autopiloto.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const vista = proposta => semCor(render(h(EcraAutopiloto, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 24, fase: 'proposta', proposta })).lastFrame());

test('resumoDaProposta: a linha «Hora H» sai do texto das turmas e fica no campo próprio; sem ela, nulo', () => {
    const com = resumoDaProposta(['PROPOSTA', 'Alfa TP1', 'Hora H: 2027-02-15 11:00', 'Proposta escrita em x.json. O config.json não foi alterado.', 'DIFF ~ Hora H: 2027-01-01 09:00 -> 2027-02-15 11:00']);
    assert.equal(com.horaH, '2027-02-15 11:00');
    assert.deepEqual(com.linhas, ['Alfa TP1', 'Proposta escrita em x.json. O config.json não foi alterado.']);
    assert.deepEqual(com.diff?.itens, [{ sinal: '~', texto: 'Hora H: 2027-01-01 09:00 -> 2027-02-15 11:00' }]);
    assert.equal(resumoDaProposta(['PROPOSTA', 'Alfa TP1']).horaH, null);
});

test('a proposta mostra a hora H numa linha própria, mesmo com muitas linhas de turmas', () => {
    const linhas = Array.from({ length: 40 }, (_, i) => `UC ${i}: T1`);
    const q = vista({ linhas, horaH: '2027-02-15 11:00', diff: { estado: 'mudancas', itens: [{ sinal: '~', texto: 'Hora H: 2027-01-01 09:00 -> 2027-02-15 11:00' }] } });
    assert.match(q, /Hora H: 2027-02-15 11:00/);
    assert.match(q, /~ Hora H: 2027-01-01 09:00 -> 2027-02-15 11:00/);
    assert.match(q, /Escreve sim/);
    assert.match(q, /Esc/); // o rodapé continua à vista: a linha da hora H não empurra nada para fora
});

test('sem hora H na proposta, a linha não aparece', () => {
    assert.doesNotMatch(vista({ linhas: ['UC 1: T1'], horaH: null, diff: { estado: 'igual', itens: [] } }), /Hora H/);
});
