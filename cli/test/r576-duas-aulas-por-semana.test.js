import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// R576 (D510): uma turma com duas aulas por semana. O núcleo escreve o horário dela como «seg 14:00–16:00, qua 14:00–16:00» (`resumoSlots`), e os painéis mostram-no mais curto, sem o perder.
const { estadoDe, quadro } = await import('./ajudas/janelas.js');
const { painelDe } = await import('./ajudas/paineis.js');
const { horarioCurto } = await import('../src/dados-dos-paineis.js');
const { resumoSlots } = createRequire(import.meta.url)('../../src/horarios.js');
const evento = (dia, de, ate) => ({ inicio: Date.parse(`2027-02-${dia}T${de}:00Z`) / 60000, inicioStr: `2027-02-${dia} ${de}`, fimStr: `2027-02-${dia} ${ate}` });

test('576: o horário do núcleo encurta-se juntando os dias com as mesmas horas', () => {
    const curto = (...e) => horarioCurto(resumoSlots(e.map(x => evento(...x))));
    assert.equal(curto(['08', '14:00', '16:00'], ['10', '14:00', '16:00']), 'seg e qua 14:00–16:00');
    assert.equal(curto(['08', '09:00', '11:00'], ['10', '09:00', '11:00'], ['12', '09:00', '11:00']), 'seg, qua e sex 09:00–11:00');
    assert.equal(curto(['08', '09:00', '11:00'], ['10', '14:00', '16:00']), 'seg 09:00–11:00, qua 14:00–16:00');
    assert.equal(curto(['08', '09:00', '11:00']), 'seg 09:00–11:00');
    assert.equal(horarioCurto(null), ''); assert.equal(horarioCurto('sem horário'), 'sem horário');
});

test('576: com duas aulas por semana, a turma escolhida mostra sempre quando são, também em janelas estreitas', () => {
    const e = estadoDe('espera'), com = horario => ({ ...e, alvos: e.alvos.map((a, i) => (i ? a : { ...a, cadeira: { ...a.cadeira, escolhas: [{ ...a.cadeira.escolhas[0], horario }] } })) });
    for (const [c, l] of [[120, 36], [100, 34], [80, 30], [80, 24], [60, 50], [44, 60]]) {
        const linha = h => painelDe(quadro(com(h), c, l), 'Alvos').linhas.find(x => x.startsWith('Turma'));
        const iguais = linha('seg 14:00–16:00, qua 14:00–16:00'), diferentes = linha('seg 09:00–11:00, qua 14:00–16:00');
        if (iguais === undefined) continue;
        assert.match(iguais, /seg e qua 14:00–16:00/, `${c}×${l}`);
        assert.match(diferentes, /seg 09:00–11:00(?:, qua 14:00–16:00| \(\+1\))/, `${c}×${l}`);
    }
});

test('576: o que cada cenário muda acaba sempre numa mudança inteira, e diz quantas ficam por mostrar', async () => {
    const motor = await import('../../site/src/demonstracao/motor.mjs'), ecras = await import('../../site/src/demonstracao/ecras.mjs');
    const { mudancasQueCabem } = await import('../src/ecra-autopiloto.js');
    const tudo = 'Álgebra TP: TP4 -> TP2; Bases PL: PL3 -> PL4; Redes TP: TP1 -> TP2';
    assert.deepEqual(mudancasQueCabem(tudo, 100, 1), [tudo]);
    assert.deepEqual(mudancasQueCabem(tudo, 56, 1), ['Álgebra TP: TP4 -> TP2; Bases PL: PL3 -> PL4; mais 1']);
    assert.deepEqual(mudancasQueCabem(tudo, 34, 1), ['Álgebra TP: TP4 -> TP2; mais 2']);
    assert.deepEqual(mudancasQueCabem(tudo, 15, 1), ['3 mudanças']); assert.deepEqual(mudancasQueCabem('', 15, 1), []);
    const semCor = q => q.replace(/\u001B\[[0-9;]*m/g, ''), base = motor.irPara('ativar');
    for (const [colunas, linhas] of [[120, 36], [100, 34], [80, 30]]) for (const fase of ['proposta', 'cenarios']) {
        const p = painelDe(semCor(ecras.quadroDe({ ...base, fase }, { colunas, linhas })), 'Cenários');
        if (!p) continue;
        const depois = p.texto.split(/(?:Manhãs livres|Tardes livres|Mais vagas|Menos buracos) +/u).slice(1);
        assert.equal(depois.length, base.cenarios.length, `${colunas} ${fase}`);
        for (const x of depois) assert.match(x.trim().replace(/ [○◉]$/u, ''), /(?:-> \w+|mais \d+|\d+ mudanças)$/u, `${colunas}×${linhas} ${fase}: «${x}»`);
    }
});
