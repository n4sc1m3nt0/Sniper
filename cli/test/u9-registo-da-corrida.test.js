import { test } from 'node:test';
import assert from 'node:assert/strict';

// R225 (U9, D238): o REGISTO do estado só mostra as linhas da corrida do agendador em curso (desde a linha «Lock do agendador adquirido. PID n.» com o PID do
// `agendador.estado.json`); sem agendador a correr diz «sem corrida em curso», em vez de linhas de corridas passadas. Dados inventados; nenhum log real é lido.
const { estadoTaticoReal } = await import('../src/dados-tatico-real.js');

const H = '2026-12-01T16:46:00.000Z';
const AGORA = new Date('2026-12-01T14:32:00.000Z');
const L = (hms, texto) => `2026-12-01T${hms}.000Z ${texto}`;
const ANTIGA = [L('09:00:00', 'Lock do agendador adquirido. PID 111.'), L('09:00:05', 'Faltam 5 minutos.'), L('09:05:00', 'Agendador terminado.')];
const ATUAL = [L('14:02:00', 'Lock do agendador adquirido. PID 4242.'), L('14:02:05', 'Relógio alinhado.'), L('14:03:00', 'Faltam 2 horas.')];
const agendadorDe = extra => ({ versao: 1, pid: 4242, atualizadoEm: '2026-12-01T14:02:40.000Z', fase: 'espera', modo: 'simulacao', horaH: H, pontos: [], prontidao: [], ...extra });
const construir = (agendador, registo, { pidVivo = () => true } = {}) => estadoTaticoReal({ agendador, alvos: [], registo, agora: AGORA, fuso: 'UTC', pidVivo });
const textos = e => e.registo.map(r => r.texto);

test('agendador a correr: só as linhas desde o arranque dele; as de corridas passadas ficam de fora', () => {
    const e = construir(agendadorDe({}), [...ANTIGA, ...ATUAL]);
    assert.deepEqual(textos(e), ['Lock do agendador adquirido. PID 4242.', 'Relógio alinhado.', 'Faltam 2 horas.']);
});

test('agendador a correr, com linhas de outro PID depois do dele: usa o arranque com o PID certo', () => {
    const e = construir(agendadorDe({}), [...ATUAL, L('14:10:00', 'Lock do agendador adquirido. PID 999.')]);
    assert.equal(textos(e)[0], 'Lock do agendador adquirido. PID 4242.');
});

test('sem a linha de arranque na cauda lida (corrida longa) mostra o que lá está', () => {
    const e = construir(agendadorDe({}), [L('14:03:00', 'Faltam 2 horas.'), L('14:03:30', 'Faltam 1,9 horas.')]);
    assert.deepEqual(textos(e), ['Faltam 2 horas.', 'Faltam 1,9 horas.']);
});

for (const [nome, agendador, opcoes] of [
    ['parado', agendadorDe({ fase: 'parado' }), {}],
    ['terminado', agendadorDe({ fase: 'terminado' }), {}],
    ['com o processo morto', agendadorDe({}), { pidVivo: () => false }],
    ['sem agendador.estado.json', null, {}]
]) {
    test(`agendador ${nome}: o REGISTO diz «sem corrida em curso» e não mostra linhas antigas`, () => {
        const e = construir(agendador, [...ANTIGA, ...ATUAL], opcoes);
        assert.deepEqual(textos(e), ['sem corrida em curso']);
        assert.equal(e.registo[0].hora, '--:--:--');
    });
}
