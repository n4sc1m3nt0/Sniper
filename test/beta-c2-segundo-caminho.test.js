'use strict';
// C2 (decisão 9 da R440): as peças do segundo caminho, isoladas. O comportamento de ponta a ponta (com as páginas
// reais e as mudanças do site) está em test/beta-c1-ensaio-de-mudancas.test.js; aqui guarda-se o acordo dos ids,
// que é o que torna o segundo caminho seguro, e que os duplos de teste (sem browser) não rebentam.
const test = require('node:test');
const assert = require('node:assert/strict');
const { idsDaLinha, linhasPelaColunaTurma, caixasPelaColunaInscrever, marcadasNaColuna } = require('../src/segundoCaminho');

/** @param {string | null} valor */
const caixa = valor => ({ getAttribute: async () => valor });
/** @param {(string | null)[]} horarios */
const linha = horarios => ({
    locator: () => ({ count: async () => horarios.length, first: () => caixa(horarios[0]) })
});

test('C2: ids iguais concordam, diferentes discordam', async () => {
    assert.equal(await idsDaLinha(linha(['248020']), caixa('248020')), 'concordam');
    assert.equal(await idsDaLinha(linha(['248020']), caixa('248021')), 'discordam');
});

test('C2: sem termo de comparação não é acordo (caixa sem valor, horário sem valor, sem horário, dois horários)', async () => {
    assert.equal(await idsDaLinha(linha(['248020']), caixa(null)), 'sem-termo');
    assert.equal(await idsDaLinha(linha(['248020']), caixa('')), 'sem-termo');
    assert.equal(await idsDaLinha(linha([null]), caixa('248020')), 'sem-termo');
    assert.equal(await idsDaLinha(linha([]), caixa('248020')), 'sem-termo');
    assert.equal(await idsDaLinha(linha(['1', '2']), caixa('1')), 'sem-termo');
});

test('C2: um erro a ler os ids não é acordo', async () => {
    const rebenta = { locator: () => { throw new Error('página fechada'); } };
    assert.equal(await idsDaLinha(rebenta, caixa('1')), 'sem-termo');
});

test('C2: com duplos de teste sem browser, o segundo caminho não acha nada e não rebenta', async () => {
    assert.deepEqual(await linhasPelaColunaTurma({}, 'TP1'), []);
    assert.equal(await caixasPelaColunaInscrever({}), null);
    assert.equal(await marcadasNaColuna({}, 3), -1);
});
