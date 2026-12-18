'use strict';
// R525 (D436, sugestão 2 aceite pelo dono): o passo das preferências do iA ganha duas perguntas opcionais, desligadas por omissão: evitar mudar
// de edifício entre aulas seguidas e um máximo de horas de aulas por dia. São opcionais na linha de comandos: sem elas, o config fica como está.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lerPreferenciasSimples, juntarPreferencias, resumoDasPreferencias } = require('../src/preferenciasSimples');

const BASE = 'livres=;periodo=qualquer;almoco=sim;buracos=sim';

test('525: edificio=sim evita mudar de edifício em 15 min; horas=6 ou 8 limita o dia', () => {
    const p = juntarPreferencias({}, lerPreferenciasSimples(`${BASE};edificio=sim;horas=6`));
    assert.equal(p.mudancaEdificioMax, 15);
    assert.equal(p.maxHorasPorDia, 6);
    assert.equal(juntarPreferencias({}, lerPreferenciasSimples(`${BASE};edificio=nao;horas=8`)).maxHorasPorDia, 8);
    assert.match(resumoDasPreferencias(p), /sem mudar de edifício/);
    assert.match(resumoDasPreferencias(p), /até 6 h por dia/);
});

test('525: «nao» e «qualquer» tiram o que estava no config; sem as chaves, o config fica', () => {
    const doConfig = { mudancaEdificioMax: 30, maxHorasPorDia: 5, docentes: { evitar: ['X'] } };
    const desligado = juntarPreferencias(doConfig, lerPreferenciasSimples(`${BASE};edificio=nao;horas=qualquer`));
    assert.equal(desligado.mudancaEdificioMax, undefined);
    assert.equal(desligado.maxHorasPorDia, undefined);
    assert.deepEqual(desligado.docentes, { evitar: ['X'] });
    const antigo = juntarPreferencias(doConfig, lerPreferenciasSimples(BASE));
    assert.equal(antigo.mudancaEdificioMax, 30);
    assert.equal(antigo.maxHorasPorDia, 5);
});

test('525: respostas mal escritas recusam-se', () => {
    assert.throws(() => lerPreferenciasSimples(`${BASE};edificio=talvez`), /edificio/);
    assert.throws(() => lerPreferenciasSimples(`${BASE};horas=7`), /horas/);
});
