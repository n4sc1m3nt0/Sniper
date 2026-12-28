import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R213 (U6e, D194, D229; o notado fora da tarefa na R212): o fim das turmas («Ordem escolhida») usava um terço do ecrã. A 100×30 ou mais passa a duas colunas:
// a ordem escolhida à esquerda (68 colunas) e à direita o painel «Gravar», que diz o que o `g` faz (ou porque não faz). Abaixo de 100×30 e sem grupos, uma só coluna.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraTurmas } = await import('../src/ecra-escolher-turmas.js');

const simples = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;]*m/g, '')).split('\n');
const GRUPOS = [
    { uc: 'Análise', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] },
    { uc: 'Álgebra', tipo: 'TP', oferta: ['TP1', 'TP2'] },
    { uc: 'Física', tipo: 'PL', oferta: ['PL1', 'PL2', 'PL3'] }
];
const PROPOSTA = { erro: null, grupos: GRUPOS, jaPreenchidas: 0 };
const FIM = { indice: 3, cursor: 0, marcadas: [], escolhas: [['TP2', 'TP1'], null, ['PL3']], podeGravar: true };
const desenhar = (extra = {}, colunas = 100, linhas = 30) => simples(render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', proposta: PROPOSTA, ...FIM, ...extra, colunas, linhas })).lastFrame());
const ESQUERDA = 68;
const direita = quadro => quadro.map(l => l.slice(ESQUERDA)).join(' ').replace(/\s+/g, ' ');

test('a 100×30 o título «Ordem escolhida» e o painel «Gravar» estão na mesma linha, o painel à direita', () => {
    const linha = desenhar().find(l => l.includes('Ordem escolhida'));
    assert.ok(linha && linha.includes('Gravar'), linha);
    assert.ok(linha.indexOf('Gravar') >= ESQUERDA);
});

test('com a gravação possível o painel diz o que o g faz e que a configuração real não é tocada', () => {
    const d = direita(desenhar());
    assert.match(d, /g grava/);
    assert.match(d, /grava a ordem como/);
    assert.match(d, /configuração real não é tocada/);
    assert.doesNotMatch(d, /config\.json/);
});

test('sem poder gravar o painel não promete o g', () => {
    assert.doesNotMatch(direita(desenhar({ podeGravar: false })), /g grava/);
    assert.doesNotMatch(direita(desenhar({ podeGravar: false, escolhas: [null, null, null] })), /g grava/);
});

test('depois de gravar o painel diz que já está gravado, e não promete o g', () => {
    const d = direita(desenhar({ podeGravar: false, resultado: { gravadas: 2, porEscolher: 1 } }));
    assert.match(d, /Já está gravado/);
    assert.doesNotMatch(d, /g grava/);
});

test('a ordem escolhida continua à esquerda, ✔ e ○ incluídos, e a mensagem de gravado não passa para o painel', () => {
    const esq = desenhar({ podeGravar: false, resultado: { gravadas: 2, porEscolher: 1 } }).map(l => l.slice(0, ESQUERDA)).join('\n');
    assert.match(esq, /Gravado como proposta \(2 grupos\)/);
    assert.match(esq, /✔ Análise · TP: TP2, TP1/);
});

test('a altura e a largura do terminal mantêm-se, com poucos e com muitos grupos, e um erro de gravação cabe', () => {
    const muitos = Array.from({ length: 40 }, (_, i) => ({ uc: `UC${i + 1}`, tipo: 'TP', oferta: ['TP1'] }));
    for (const [colunas, linhas] of [[100, 30], [120, 34], [160, 40]]) {
        for (const extra of [{}, { proposta: { erro: null, grupos: muitos, jaPreenchidas: 2 }, indice: 40, escolhas: muitos.map(() => ['TP1']) }, { podeGravar: true, resultado: { erro: 'sem-permissao' } }]) {
            const q = desenhar(extra, colunas, linhas);
            assert.equal(q.length, linhas);
            for (const l of q) assert.ok([...l].length <= colunas);
        }
    }
});

for (const [colunas, linhas] of [[99, 30], [100, 29], [80, 24]]) {
    test(`a ${colunas}×${linhas} o fim fica numa só coluna, sem o painel «Gravar»`, () => {
        assert.ok(!desenhar({}, colunas, linhas).join('\n').includes('Gravar'));
    });
}

test('sem grupos não há painel «Gravar»', () => {
    assert.ok(!desenhar({ proposta: { erro: null, grupos: [], jaPreenchidas: 0 }, indice: 0, escolhas: [] }).join('\n').includes('Gravar'));
});
