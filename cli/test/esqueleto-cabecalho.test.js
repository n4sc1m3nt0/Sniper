import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R135 (1.ª parte, D148): cabeçalho com o nome em degradé, linha com o troço de 9 colunas em degradé e rodapé com
// linha por cima e teclas a destaque (docs/PLANO-CLI-NOVA.md, tabela de peças). O degradé só existe a 24 bits (D140).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Text } = await import('ink');
const { Ecra } = await import('../src/ecra.js');
const { aplicarTema, degradeDe, TEMA } = await import('../src/tema.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const base = { colunas: 80, linhas: 24, modo: 'simulacao', nome: 'UC-Sniper', versao: '2.0.137', contexto: 'Estado', teclas: 'Enter continua · q sai' };
const quadro = (props = {}) => render(h(Ecra, { ...base, ...props }, h(Text, null, 'corpo'))).lastFrame().split('\n');
const LILAS = '38;2;196;181;253';
const AZUL = '38;2;140;200;240';

test('degradeDe: vai do lilás #C4B5FD ao azul #8CC8F0, letra a letra, só a 24 bits', () => {
    const cores = degradeDe(9, 24);
    assert.equal(cores.length, 9);
    assert.equal(cores[0], '#C4B5FD');
    assert.equal(cores[8], '#8CC8F0');
    assert.deepEqual(degradeDe(1, 24), ['#C4B5FD']);
    assert.deepEqual(degradeDe(0, 24), []);
});

test('degradeDe: a 256 cores, a 16 e sem cor não há degradé (o tom da identidade, liso)', () => {
    for (const profundidade of [8, 4, 0]) {
        const cores = degradeDe(5, profundidade);
        assert.equal(cores.length, 5);
        assert.equal(new Set(cores).size, 1, `a ${profundidade} só há um tom`);
    }
});

test('cabeçalho: o nome tem o degradé do mockup, da primeira à última letra', () => {
    const linha = quadro()[0];
    assert.ok(linha.includes(`${LILAS}m`) && linha.includes(`${LILAS}mU`), 'a primeira letra é lilás');
    assert.ok(linha.includes(`${AZUL}mr`), 'a última letra é azul');
    assert.match(semCor(linha), /^ ✦ UC-Sniper v2\.0\.137\s/, 'o texto não muda');
});

test('linha por baixo do cabeçalho: troço de 9 colunas em degradé e depois ─ até ao fim', () => {
    const crua = quadro()[1];
    assert.match(semCor(crua), /^ ━{9}─{69} ?$/);
    assert.ok(crua.includes(`${LILAS}m━`), 'o troço começa lilás');
    assert.ok(crua.includes(`${AZUL}m━`), 'o troço acaba azul');
});

test('rodapé: linha ─ por cima, a tecla a destaque e a descrição em secundário', () => {
    const linhas = quadro();
    assert.match(semCor(linhas[22]), /^ ─{78} ?$/, 'linha por cima do rodapé');
    assert.match(semCor(linhas[23]), /^ Enter continua · q sai · \? ajuda · d detalhes · : comandos/);
    const rodape = linhas[23];
    assert.ok(rodape.includes(`${'38;2;242;180;156'}mEnter`), 'Enter a destaque (#F2B49C)');
    assert.ok(rodape.includes(`${'38;2;242;180;156'}m?`), '? a destaque');
    assert.ok(rodape.includes(`${'38;2;143;141;149'}m continua`), 'a descrição em secundário (#8F8D95)');
});

test('rodapé: no modo compacto fica numa linha só, sem a linha por cima', () => {
    const linhas = quadro({ colunas: 60, linhas: 20 });
    assert.equal(linhas.length, 20);
    assert.match(semCor(linhas[19]), /^ Enter continua/);
    assert.doesNotMatch(semCor(linhas[18]), /^ ─{20}/);
});

test('o ecrã continua a ter a altura do terminal e nenhuma linha passa da largura', () => {
    for (const [colunas, linhas] of [[60, 20], [80, 24], [120, 30]]) {
        const q = quadro({ colunas, linhas });
        assert.equal(q.length, linhas);
        q.forEach((l, i) => assert.ok(semCor(l).length <= colunas, `linha ${i + 1} a ${colunas}x${linhas}`));
    }
});

test('a 256 cores não há degradé: nome e troço em lilás liso, e o rodapé usa o destaque de 256', () => {
    aplicarTema({ cores: '256', tema: 'escuro' });
    try {
        const q = quadro();
        assert.ok(!q[0].includes('38;2;'), 'nenhum tom de 24 bits no cabeçalho');
        assert.ok(!q[1].includes('38;2;'), 'nenhum tom de 24 bits na linha');
        assert.ok(q[0].includes('38;5;147m'), 'identidade a 256 cores (147)');
        assert.ok(q[1].includes('38;5;147m━'), 'o troço também');
        assert.ok(q[23].includes('38;5;216m'), 'destaque a 256 cores (216)');
    } finally {
        aplicarTema({ cores: '24', tema: 'escuro' });
    }
    assert.equal(TEMA.identidade, '#B9B4F2', 'o tema de 24 bits foi reposto');
});

test('sem cor: o desenho é o mesmo, sem nenhum código de cor', () => {
    aplicarTema({ cores: '0', tema: 'escuro' });
    try {
        const q = quadro();
        assert.match(semCor(q[1]), /^ ━{9}─{69} ?$/);
        assert.match(semCor(q[22]), /^ ─{78} ?$/);
        assert.match(semCor(q[23]), /^ Enter continua · q sai/);
        assert.ok(!/38;[25];/.test(q.join('\n')), 'nenhuma cor de 24 ou 256 bits');
    } finally {
        aplicarTema({ cores: '24', tema: 'escuro' });
    }
});
