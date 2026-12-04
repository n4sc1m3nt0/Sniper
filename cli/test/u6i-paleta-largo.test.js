import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R217 (U6i; D194, D229, D231): a paleta («:») em duas colunas a 100×30 ou mais.
// À esquerda a pesquisa e a lista só com os comandos; à direita o painel SELECIONADO com o comando escolhido e a descrição inteira.
// Sem resultados, ou abaixo de 100×30, uma coluna só, como estava. É só desenho: a paleta continua a nunca correr nada (D103).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraPaletaTatica } = await import('../src/ecra-tatico-paleta.js');
const { COMANDOS } = await import('../src/paleta.js');

const limpo = quadro => quadro.replace(/\u001B\[[0-9;]*m/gu, '');
const linhasDe = quadro => limpo(quadro).split('\n');
const coluna = (quadro, palavra) => { const l = linhasDe(quadro).find(x => x.includes(palavra)); return l ? l.indexOf(palavra) : -1; };
const esquerda = quadro => linhasDe(quadro).map(l => l.slice(0, 71)).join('\n');
const direita = quadro => linhasDe(quadro).map(l => l.slice(71)).join(' ').replace(/\s+/gu, ' ');
const desenhar = (paleta = {}, colunas = 100, linhas = 30) => render(h(EcraPaletaTatica, { modo: 'simulacao', hora: '14:32', paleta: { texto: '', indice: 0, mostrado: null, ...paleta }, colunas, linhas })).lastFrame();

test('paleta larga (100×30): o painel SELECIONADO fica à direita com o comando escolhido e a descrição inteira', () => {
    const q = desenhar({ indice: 3 });
    const c = COMANDOS[3];
    assert.ok(coluna(q, 'SELECIONADO') >= 71, 'painel na coluna da direita');
    assert.match(direita(q), new RegExp(`SELECIONADO +4/${COMANDOS.length}`, 'u'));
    assert.ok(direita(q).includes(c.comando), 'o comando no painel');
    assert.ok(direita(q).includes(c.descricao), 'a descrição inteira, a quebrar linha');
    assert.ok(coluna(q, 'COMANDOS') < 5, 'a lista à esquerda');
});

test('paleta larga: a lista da esquerda só tem os comandos; a descrição vê-se só a do escolhido', () => {
    const q = desenhar({ indice: 0 });
    for (const c of COMANDOS) assert.ok(esquerda(q).includes(c.comando), c.comando);
    assert.ok(!esquerda(q).includes(COMANDOS[0].descricao), 'a descrição não fica na lista');
    for (const c of COMANDOS.slice(1)) assert.ok(!limpo(q).includes(c.descricao), `a descrição de ${c.nome} só aparece quando escolhido`);
});

test('paleta larga: o painel segue o cursor e a dica do comando mostrado fica à esquerda', () => {
    const q = desenhar({ indice: 1, mostrado: 'npm run relatorio' });
    assert.ok(direita(q).includes(COMANDOS[1].descricao));
    assert.match(esquerda(q), /Corre noutro terminal: npm run relatorio/u);
});

test('paleta: abaixo de 100×30 uma coluna só, com a descrição em cada linha e sem painel', () => {
    for (const [c, l] of [[99, 30], [100, 29], [80, 24]]) {
        const q = desenhar({}, c, l);
        assert.ok(!limpo(q).includes('SELECIONADO'), `${c}×${l}`);
        assert.ok(limpo(q).includes(COMANDOS[0].comando), `${c}×${l}`);
    }
    assert.ok(limpo(desenhar({}, 100, 29)).includes('Estado de cada UC'), 'descrição na lista');
});

test('paleta larga sem resultados: uma coluna só, diz-o uma vez e não inventa painel', () => {
    const q = limpo(desenhar({ texto: 'zzzz' }));
    assert.equal(q.match(/Nenhum comando/gu).length, 1);
    assert.ok(!q.includes('SELECIONADO'));
});

test('paleta larga: ocupa a altura e a largura todas', () => {
    const ls = linhasDe(desenhar({ indice: 2 }, 120, 34));
    assert.equal(ls.length, 34);
    assert.ok(ls.every(l => l.length === 120));
});
