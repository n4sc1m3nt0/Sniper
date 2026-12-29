import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// C5.5i-2b (AC-U8, R391): a ajuda («Rato clica…», o terceiro sítio da AC-U8 da auditoria da R369) fica alinhada. Dois defeitos: (1) a linha «Rato» tinha o rótulo de 5 colunas
// e as outras teclas de 4, por isso a descrição do rato ficava uma coluna à direita das outras, nos dois desenhos (largo e compacto); (2) no painel largo as linhas seguintes
// da descrição ganhavam o espaço a mais que o `wrap` do Ink deixa quando a linha anterior enche exatamente. A correção dá a todas as teclas a mesma coluna e parte a descrição
// por nós (`quebrarEmLinhas`, C5.5i-2a), cada linha à parte.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');

const semCor = q => semMoldura(q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, ''));
const TECLAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'c']);
const ajuda = (colunas, linhas, extra = {}) => semCor(render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas, linhas, teclas: TECLAS, comRato: true, ...extra })).lastFrame()).split('\n');
const RATO = 'clica numa tecla do rodapé ou numa linha; a roda percorre a lista';
const COLUNA = 7; // largura do rótulo da tecla: «Ctrl+C» cabe com um espaço

/** O painel das teclas (desenho largo): as linhas desde a seguir ao título «Teclas» até à primeira linha em branco, cortadas na coluna do painel. */
function painel(q) {
    const titulo = q.findIndex(l => l.includes('Teclas') && l.includes('Ajuda'));
    assert.ok(titulo >= 0, 'sem o painel Teclas ao lado da Ajuda');
    const x0 = q[titulo].indexOf('Teclas');
    const linhas = [];
    for (const l of q.slice(titulo + 1)) {
        const parte = [...l].slice(x0).join('');
        if (parte.trim() === '') break;
        linhas.push(parte);
    }
    return linhas;
}

test('ajuda larga: todas as teclas, incluindo Esc e Rato, têm a descrição na mesma coluna', () => {
    for (const [c, l] of [[100, 30], [120, 30], [140, 36]]) {
        const linhas = painel(ajuda(c, l));
        const comRotulo = linhas.filter(x => /^\S/u.test(x));
        assert.ok(comRotulo.length >= 10, `${c}×${l}: poucas teclas no painel (${comRotulo.length})`);
        for (const x of comRotulo) {
            assert.ok(/\s/u.test([...x][COLUNA - 1]), `${c}×${l}: «${x}» não deixa um espaço antes da coluna ${COLUNA}`);
            assert.ok(/\S/u.test([...x][COLUNA]), `${c}×${l}: a descrição de «${x}» não começa na coluna ${COLUNA}`);
        }
        const rato = comRotulo.find(x => x.startsWith('Rato'));
        assert.ok(rato, `${c}×${l}: sem a linha do Rato`);
    }
});

test('ajuda larga: as linhas seguintes de uma descrição começam na coluna da descrição, sem espaço a mais, em várias larguras', () => {
    for (let colunas = 100; colunas <= 140; colunas++) {
        for (const linhas of [30, 36]) {
            for (const x of painel(ajuda(colunas, linhas))) {
                if (/^\S/u.test(x)) continue; // uma linha com rótulo
                assert.match(x, new RegExp(`^ {${COLUNA}}\\S`, 'u'), `${colunas}×${linhas}: «${x}» devia começar na coluna ${COLUNA} (a da descrição)`);
            }
        }
    }
});

test('ajuda larga: o texto do rato fica inteiro e na mesma ordem em qualquer largura', () => {
    for (let colunas = 100; colunas <= 140; colunas += 3) {
        const linhas = painel(ajuda(colunas, 30));
        const i = linhas.findIndex(x => x.startsWith('Rato'));
        assert.ok(i >= 0, `${colunas}: sem a linha do Rato`);
        const colado = [linhas[i], ...linhas.slice(i + 1)].map(x => x.trim()).join(' ').replace(/^Rato +/u, '');
        assert.equal(colado, RATO, `${colunas}: o texto do rato mudou`);
    }
});

test('ajuda compacta: Esc, Rato e as teclas têm a descrição na mesma coluna', () => {
    for (const [c, l] of [[80, 24], [90, 24]]) {
        const q = ajuda(c, l);
        // C5.5n: no desenho compacto as teclas curtas vão duas por linha; o `Esc` fica na segunda coluna de um par. A descrição fica sempre COLUNA colunas depois do rótulo.
        const colunas = [];
        for (const [rotulo, palavra] of [['?', 'ajuda'], ['Esc', 'fecha'], ['Rato', 'clica']]) {
            const linha = q.find(x => new RegExp(`(^| )${rotulo.replace('?', '\\?')} +${palavra}`, 'u').test(x));
            assert.ok(linha, `${c}×${l}: sem a linha «${rotulo}»`);
            colunas.push(linha.indexOf(palavra, linha.indexOf(rotulo)) - linha.indexOf(rotulo));
        }
        assert.deepEqual(colunas, [COLUNA, COLUNA, COLUNA], `${c}×${l}: a descrição devia começar ${COLUNA} colunas depois do rótulo: ${colunas}`);
        assert.ok(q.some(x => x.includes(`Rato   ${RATO}`)), `${c}×${l}: o texto do rato não cabe inteiro`);
    }
});

test('ajuda sem rato: as teclas continuam alinhadas na mesma coluna (a coluna não depende de haver rato)', () => {
    const linhas = painel(ajuda(100, 30, { comRato: false }));
    assert.ok(!linhas.some(x => x.startsWith('Rato')), 'sem rato não há linha do Rato');
    for (const x of linhas.filter(y => /^\S/u.test(y))) assert.ok(/\S/u.test([...x][COLUNA]) && /\s/u.test([...x][COLUNA - 1]), `«${x}» fora da coluna ${COLUNA}`);
});
