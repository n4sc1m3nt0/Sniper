import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// C5.5j-1 (AC-U9, D385 a D387, R395): a ajuda ganha um Glossário curto com os nomes internos que o utilizador vê e ninguém explica: iA, autopiloto, agendador, hora H e alvo
// («assegurado», «em mira» e os T-60/T-10/T-2 já têm a sua explicação nos Alvos e na Hora H). O texto das definições é um RASCUNHO para o dono rever (D387): estes testes
// fixam a estrutura (os termos, o sítio, a coluna, o que cabe), não as palavras, para a revisão do texto não os partir.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');

const semCor = q => semMoldura(q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, ''));
const TODAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 'i', 'c']);
const ajuda = (colunas, linhas, extra = {}) => semCor(render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas, linhas, teclas: TODAS, comRato: true, ...extra })).lastFrame()).split('\n');
const TERMOS = ['iA', 'autopiloto', 'agendador', 'hora H', 'alvo'];

/** As linhas do glossário: da linha do título até à primeira linha em branco, cortadas na coluna da esquerda (o painel das teclas fica à direita). */
function glossario(q, larguraEsq) {
    const i = q.findIndex(l => /^ Glossário ─/u.test(l));
    if (i < 0) return null;
    const linhas = [];
    for (const l of q.slice(i + 1)) {
        const parte = [...l].slice(0, larguraEsq).join('');
        if (parte.trim() === '') break;
        linhas.push(parte);
    }
    return linhas;
}

test('desenho largo (100×30 e mais): há o Glossário com os cinco termos, cada um com a sua descrição, na mesma coluna', () => {
    for (const [c, l] of [[100, 30], [120, 36], [140, 40]]) {
        const q = ajuda(c, l);
        const esq = c - 28 - 1; // a largura da coluna da esquerda
        const linhas = glossario(q, esq);
        assert.ok(linhas, `${c}×${l}: sem o título Glossário`);
        const colunas = [];
        for (const termo of TERMOS) {
            const linha = linhas.find(x => x.startsWith(` ${termo} `));
            assert.ok(linha, `${c}×${l}: sem a linha do termo «${termo}»`);
            const resto = linha.slice(1 + termo.length);
            assert.match(resto, /^ +\S/u, `${c}×${l}: «${termo}» sem descrição`);
            colunas.push(1 + termo.length + resto.search(/\S/u));
        }
        assert.equal(new Set(colunas).size, 1, `${c}×${l}: as descrições não começam na mesma coluna: ${colunas}`);
        assert.ok(q.length <= l, `${c}×${l}: ${q.length} linhas`);
        assert.ok(q.some(x => /Esc fechar/u.test(x)), `${c}×${l}: o rodapé desapareceu`);
    }
});

test('o glossário vem depois da Hora H e prontidão, antes do rodapé, e cada termo aparece uma só vez como entrada', () => {
    const q = ajuda(100, 30);
    const hora = q.findIndex(l => l.includes('Hora H e prontidão'));
    const gl = q.findIndex(l => /^ Glossário ─/u.test(l));
    const rodape = q.findIndex(l => /Esc fechar/u.test(l));
    assert.ok(hora >= 0 && gl > hora && rodape > gl, `ordem: hora ${hora}, glossário ${gl}, rodapé ${rodape}`);
    const linhas = glossario(q, 71);
    for (const t of TERMOS) assert.equal(linhas.filter(x => x.startsWith(` ${t} `)).length, 1, `«${t}» deve ter uma entrada`);
});

test('desenho compacto: só há glossário quando sobra espaço (a 80×24 continua a caber tudo como na R392)', () => {
    for (const [c, l, ha] of [[80, 24, false], [80, 28, false], [90, 30, false], [80, 31, true], [80, 33, true], [80, 40, true], [99, 36, true]]) {
        const q = ajuda(c, l);
        assert.equal(q.some(x => /^ Glossário ─/u.test(x)), ha, `${c}×${l}: glossário ${ha ? 'devia' : 'não devia'} aparecer`);
        assert.ok(q.length <= l, `${c}×${l}: ${q.length} linhas`);
        for (const t of ['Ajuda', 'Alvos', 'Hora H e prontidão', 'Teclas']) assert.ok(q.some(x => x.includes(t)), `${c}×${l}: sem «${t}»`);
        assert.ok(q.join('\n').includes('configurações'), `${c}×${l}: sem as teclas`);
        if (ha) for (const t of TERMOS) assert.ok(q.some(x => x.startsWith(` ${t} `)), `${c}×${l}: sem «${t}»`);
    }
});

test('o glossário não traz nomes de ficheiros nem variáveis (a j-2 e a j-3 tiram-nos dos outros sítios, não se põem aqui)', () => {
    const q = ajuda(120, 36).join('\n');
    const bloco = q.slice(q.indexOf('Glossário'));
    assert.doesNotMatch(bloco.split('\n').map(l => [...l].slice(0, 91).join('')).join('\n'), /DRY_RUN|auth\.json|config\.json|\.env/u);
});

test('o glossário também aparece em SEM DADOS e sem rato', () => {
    for (const extra of [{ semDados: true }, { comRato: false }]) {
        const q = ajuda(100, 30, extra);
        assert.ok(q.some(x => /^ Glossário ─/u.test(x)), JSON.stringify(extra));
        assert.ok(q.length <= 30);
    }
});

test('ecrã pequeno demais continua a dizer só que é pequeno (sem glossário)', () => {
    const q = ajuda(50, 12).join('\n');
    assert.doesNotMatch(q, /Glossário/u);
});
