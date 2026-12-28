import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R212 (U6d, D194, D229, F18 da auditoria): o ecrã das turmas usava um terço do ecrã. A 100×30 ou mais passa a ter duas colunas, como o estado:
// a lista à esquerda (a largura do estado, 68 a 100 colunas) e à direita o painel «Ordem escolhida» (um grupo por linha, com o sinal do estado)
// e uma linha de ajuda. Abaixo de 100×30 fica uma só coluna, como estava. O fim ganhou o seu painel na R213 (`u6e-fim-das-turmas.test.js`); o ecrã sem grupos não muda.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraTurmas } = await import('../src/ecra-escolher-turmas.js');
const { ASPETO } = await import('../src/aspeto.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const SEM_ESCAPES = /\u001B\[[0-9;]*m/g;
const simples = quadro => semMoldura(quadro.replace(SEM_ESCAPES, '')).split('\n');

/** As células de cada linha, com a cor do texto e do fundo (r,g,b). */
function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let fg = null; let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], fg, bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0') { fg = null; bg = null; } else if (p[i] === '39') fg = null;
                else if (p[i] === '49') bg = null;
                else if (p[i] === '38' && p[i + 1] === '2') { fg = p.slice(i + 2, i + 5).join(','); i += 4; } else if (p[i] === '48' && p[i + 1] === '2') { bg = p.slice(i + 2, i + 5).join(','); i += 4; }
            }
        }
        return saida;
    });
}

const GRUPOS = [
    { uc: 'Análise', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { uc: 'Álgebra', tipo: 'TP', oferta: ['TP1', 'TP2'] },
    { uc: 'Física', tipo: 'PL', oferta: ['PL1', 'PL2', 'PL3'] }
];
const PROPOSTA = { erro: null, grupos: GRUPOS, jaPreenchidas: 0 };
const ESTADO = { indice: 2, cursor: 1, marcadas: ['PL3'], escolhas: [['TP2', 'TP1'], null] };
const desenhar = (extra = {}, colunas = 100, linhas = 30) => render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', proposta: PROPOSTA, ...ESTADO, ...extra, colunas, linhas })).lastFrame();
const ESQUERDA = 68; // 100 - 2 - 28 - 2, a mesma largura do estado

test('a 100×30 o título da lista e o painel «Ordem escolhida» estão na mesma linha, o painel à direita da lista', () => {
    const linhas = simples(desenhar());
    const linha = linhas.find(l => l.includes('Turmas'));
    assert.ok(linha, 'há uma linha com Turmas');
    assert.ok(linha.includes('Ordem escolhida'), `o painel está na linha do título: «${linha}»`);
    assert.ok(linha.indexOf('Ordem escolhida') >= ESQUERDA, `o painel começa depois da lista (coluna ${linha.indexOf('Ordem escolhida')})`);
});

test('o painel diz cada grupo: ✔ com a ordem, – saltado, ▸ o que está aberto; nunca só a cor', () => {
    const direita = simples(desenhar()).map(l => l.slice(ESQUERDA));
    const texto = direita.join('\n');
    assert.match(texto, /✔ Análise · TP/);
    assert.match(texto, /TP2, TP1/);
    assert.match(texto, /– Álgebra · TP/);
    assert.match(texto, /saltado/);
    assert.match(texto, /▸ Física · PL/);
});

test('o painel diz que a ordem das marcas é a ordem de preferência', () => {
    const texto = simples(desenhar()).map(l => l.slice(ESQUERDA)).join(' ').replace(/\s+/g, ' ');
    assert.match(texto, /ordem das marcas/);
    assert.match(texto, /preferência/);
});

test('o ✔ do painel vai na cor de sucesso', () => {
    const grelha = celulas(desenhar());
    const sucesso = rgb(ASPETO.sucesso);
    const achado = grelha.some(l => l.slice(ESQUERDA).some(x => x.c === '✔' && x.fg === sucesso));
    assert.ok(achado, 'um ✔ à direita com a cor de sucesso');
});

test('o fundo de realce só pinta a coluna da lista, nunca o painel', () => {
    const SEL = rgb(ASPETO.selecao);
    const pintadas = celulas(desenhar()).map(l => l.map((x, i) => (x.bg === SEL ? i : -1)).filter(i => i >= 0)).filter(l => l.length);
    assert.equal(pintadas.length, 1, 'só uma linha pintada');
    assert.ok(Math.max(...pintadas[0]) < ESQUERDA + 1, `o realce acaba na lista (última célula ${Math.max(...pintadas[0])})`);
});

test('o painel começa a seguir ao título, não no meio do ecrã: a lista continua onde estava', () => {
    const linhas = simples(desenhar());
    const i = linhas.findIndex(l => l.includes('Turmas'));
    assert.match(linhas[i + 1], /^ Física · PL/);
    assert.match(linhas[i + 2], /PL1/);
});

test('o ecrã continua a ter a altura e a largura do terminal e nenhuma linha passa da largura', () => {
    for (const [colunas, linhas] of [[100, 30], [120, 34], [160, 40]]) {
        const quadro = simples(desenhar({}, colunas, linhas));
        assert.equal(quadro.length, linhas, `${colunas}×${linhas}: altura`);
        for (const [i, l] of quadro.entries()) assert.ok([...l].length <= colunas, `${colunas}×${linhas}: a linha ${i} cabe`);
    }
});

for (const [colunas, linhas] of [[99, 30], [100, 29], [80, 24]]) {
    test(`a ${colunas}×${linhas} fica uma só coluna, sem o painel`, () => {
        assert.ok(!simples(desenhar({}, colunas, linhas)).join('\n').includes('Ordem escolhida'));
    });
}

test('com muitos grupos o painel mostra uma fatia em torno do aberto e diz quantos ficam fora, sem passar da altura', () => {
    const muitos = Array.from({ length: 40 }, (_, i) => ({ uc: `UC${i + 1}`, tipo: 'TP', oferta: ['TP1', 'TP2'] }));
    const escolhas = Array.from({ length: 20 }, () => ['TP1']);
    const quadro = simples(desenhar({ proposta: { erro: null, grupos: muitos, jaPreenchidas: 0 }, indice: 20, cursor: 0, marcadas: [], escolhas }));
    assert.equal(quadro.length, 30);
    const direita = quadro.map(l => l.slice(ESQUERDA)).join('\n');
    assert.match(direita, /▸ UC21 · TP/);
    assert.match(direita, /… \+\d+ (acima|abaixo)/);
});

test('um nome de grupo comprido corta-se no painel e não parte a linha da lista', () => {
    const comprido = [{ uc: 'Introdução à Programação Orientada a Objetos e Estruturas de Dados Avançadas', tipo: 'TP', oferta: ['TP1', 'TP2'] }, ...GRUPOS];
    const quadro = simples(desenhar({ proposta: { erro: null, grupos: comprido, jaPreenchidas: 0 }, indice: 0, escolhas: [], marcadas: [] }));
    assert.equal(quadro.length, 30);
    for (const l of quadro) assert.ok([...l].length <= 100);
});

test('o fim («Ordem escolhida», com o painel «Gravar» desde a R213) e o ecrã sem grupos: o título «Ordem escolhida» uma só vez, nenhum painel sem grupos', () => {
    const fim = simples(desenhar({ indice: 3, escolhas: [['TP2'], null, ['PL1']], marcadas: [] })).join('\n');
    assert.equal(fim.split('Ordem escolhida').length - 1, 1);
    const vazio = simples(desenhar({ proposta: { erro: null, grupos: [], jaPreenchidas: 0 } })).join('\n');
    assert.ok(!vazio.includes('Ordem escolhida'));
});

test('com um só grupo o painel não resume nada (sem sinais, sem «Ordem escolhida») e fica só a ajuda', () => {
    const um = { erro: null, grupos: [GRUPOS[0]], jaPreenchidas: 0 };
    const direita = simples(desenhar({ proposta: um, indice: 0, cursor: 0, marcadas: [], escolhas: [] })).map(l => l.slice(ESQUERDA)).join('\n');
    assert.ok(!direita.includes('Ordem escolhida'));
    assert.ok(!/[▸✔–]/.test(direita));
    assert.match(direita, /preferência/);
});
