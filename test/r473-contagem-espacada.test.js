'use strict';
// Decisão 3 (R471, aceite com `ok`): à espera da hora H, o agendador escrevia «Faltam N minutos. A verificar de novo em 30s...» de 30 em 30 segundos,
// mesmo com a hora H a semanas: no Mac do dono eram cerca de 2900 linhas por dia sem nada de novo. Agora, com a hora H a mais de uma hora, a linha
// só se escreve de 30 em 30 minutos (e na primeira volta); a verificação continua de 30 em 30 segundos (o salto do relógio é visto na mesma), e a
// menos de uma hora tudo fica como antes (de 30 em 30 segundos, e no último minuto segundo a segundo).
const test = require('node:test');
const assert = require('node:assert/strict');
const { esperarAte, INTERVALO_DA_CONTAGEM_LONGE_MS } = require('../src/agendar');

const MIN = 60_000;
/** @param {string} l os minutos da linha «Faltam N minutos», ou NaN */
const minutos = l => Number((/^Faltam (\d+\.\d) minutos/.exec(l) ?? [])[1]);

/** Um relógio falso: `dormir` avança a parede e o monótono juntos; regista cada espera. */
function relogio(inicio = Date.UTC(2027, 1, 15, 6, 0, 0)) {
    let parede = inicio;
    let mono = 0;
    const esperas = [];
    return {
        agora: () => parede,
        monotono: () => mono,
        dormir: async ms => { esperas.push(ms); parede += ms; mono += ms; },
        esperas
    };
}

test('473: com a hora H a 5 horas, a linha «Faltam» escreve-se de 30 em 30 minutos até faltar uma hora, e depois de 30 em 30 segundos', async () => {
    const r = relogio();
    const alvo = new Date(r.agora() + 5 * 60 * MIN);
    const linhas = [];
    await esperarAte(alvo, 0, { agora: r.agora, monotono: r.monotono, dormir: r.dormir, log: (...a) => linhas.push(a.join(' ')) });
    assert.equal(r.agora() >= alvo.getTime(), true, 'só sai na hora H');
    const longe = linhas.filter(l => minutos(l) > 60);
    // De 30 em 30 minutos: 300 a 90. A de 60.5 não se escreve (só passaram 29.5 minutos desde a de 90); a de 60.0 já é «perto».
    assert.deepEqual(longe.map(l => minutos(l).toFixed(1)), ['300.0', '270.0', '240.0', '210.0', '180.0', '150.0', '120.0', '90.0']);
    const perto = linhas.filter(l => minutos(l) <= 60);
    assert.equal(perto.length, 118, 'de 60.0 a 1.5 minutos, de 30 em 30 segundos, como antes');
    assert.ok(linhas.some(l => /^Faltam \d+\.\d segundos\.\.\.$/.test(l)), 'o último minuto segundo a segundo, como antes');
    assert.ok(r.esperas.filter(ms => ms === 30_000).length >= 5 * 120 - 2, 'a verificação continua de 30 em 30 segundos');
    assert.equal(INTERVALO_DA_CONTAGEM_LONGE_MS, 30 * MIN);
});

test('473: a hora H a 62 dias dá 48 linhas por dia, não 2880', async () => {
    const r = relogio();
    const alvo = new Date(r.agora() + 62 * 24 * 60 * MIN);
    const linhas = [];
    const fimDoDia = r.agora() + 24 * 60 * MIN;
    const parar = new Error('fim do dia');
    await assert.rejects(esperarAte(alvo, 0, { agora: r.agora, monotono: r.monotono, log: (...a) => linhas.push(a.join(' ')),
        dormir: async ms => { if (r.agora() >= fimDoDia) throw parar; await r.dormir(ms); } }), parar);
    assert.equal(linhas.length, 49, 'a primeira e uma a cada 30 minutos durante 24 horas');
    assert.match(linhas[0], /^Faltam 89280\.0 minutos\. A verificar de novo em 30s\.\.\.$/);
});

test('473: o salto do relógio continua a ser visto a cada 30 segundos, mesmo sem linha', async () => {
    const r = relogio();
    const alvo = new Date(r.agora() + 10 * 60 * MIN);
    let voltas = 0;
    let salto = 0;
    await assert.rejects(esperarAte(alvo, 0, { agora: () => r.agora() + salto, monotono: r.monotono, log: () => {}, toleranciaSaltoMs: 5000,
        dormir: async ms => { voltas++; await r.dormir(ms); if (voltas === 3) salto = 60 * MIN; } }), /Salto do relógio/);
    assert.equal(voltas, 3, 'parou na volta em que o relógio saltou, não 30 minutos depois');
});

test('473: com a hora H a menos de uma hora, nada muda: uma linha por volta', async () => {
    const r = relogio();
    const alvo = new Date(r.agora() + 10 * MIN);
    const linhas = [];
    await esperarAte(alvo, 0, { agora: r.agora, monotono: r.monotono, dormir: r.dormir, log: (...a) => linhas.push(a.join(' ')) });
    assert.equal(linhas.filter(l => / minutos\. /.test(l)).length, 18, 'de 10.0 a 1.5 minutos, de 30 em 30 segundos');
});
