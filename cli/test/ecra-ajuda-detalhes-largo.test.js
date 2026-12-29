import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// R216 (U6h; D194, D229, D231): a ajuda e os detalhes em duas colunas a 100×30 ou mais.
// Ajuda: a lista de teclas passa para o painel da direita (28), o resto fica à esquerda. Detalhes: o alvo escolhido passa para o painel da direita, com o detalhe inteiro.
// Abaixo de 100×30 (ou com a altura curta) tudo fica numa coluna, como estava.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const limpo = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;]*m/gu, ''));
const linhasDe = quadro => limpo(quadro).split('\n');
const coluna = (quadro, palavra) => { const l = linhasDe(quadro).find(x => x.includes(palavra)); return l ? l.indexOf(palavra) : -1; };
const direita = quadro => linhasDe(quadro).map(l => l.slice(71)).join(' ').replace(/\s+/gu, ' ');
const TODAS = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓', 'e', 't', 'a', 'c']);
const ajuda = (colunas = 100, linhas = 30) => render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas, linhas, teclas: TODAS })).lastFrame();
const estado = { ...ESTADOS_DEMO.find(e => e.id === 'incerta') };
estado.selecionado = estado.alvos.findIndex(a => a.estado === 'incerto');
const detalhes = (colunas = 100, linhas = 30, extra = {}) => render(h(EcraDetalhes, { estado, caminhos: {}, colunas, linhas, ...extra })).lastFrame();

test('ajuda larga (100×30): as teclas ficam no painel da direita e o resto à esquerda', () => {
    const q = ajuda();
    assert.ok(coluna(q, 'Teclas') >= 71, 'Teclas na coluna da direita');
    assert.ok(coluna(q, 'Ajuda') < 5 && coluna(q, 'Alvos') < 5 && coluna(q, 'Hora H e prontidão') < 5, 'o resto à esquerda');
    assert.match(direita(q), /ensaio/u);
    assert.doesNotMatch(direita(q), /automação/u, 'R325 (U15b): a automação já não tem tecla');
    assert.match(direita(q), /Esc fecha a ajuda/u);
});

test('ajuda larga: o texto comprido faz quebra de linha em vez de ser cortado', () => {
    const q = ajuda();
    const esq = linhasDe(q).map(l => l.slice(0, 71)).join(' ').replace(/\s+/gu, ' ');
    assert.match(esq, /confirma à mão no InforEstudante/u);
    assert.match(esq, /nunca conta como certo\)/u);
    assert.match(direita(q), /o Enter abre o detalhe dele/u);
});

test('ajuda: abaixo de 100×30 (ou com menos de 30 linhas) fica numa coluna só', () => {
    for (const [c, l] of [[99, 30], [100, 29], [80, 24]]) assert.ok(coluna(ajuda(c, l), 'Teclas') < 5, `${c}×${l}`);
});

test('ajuda larga: o ecrã ocupa a altura e a largura todas', () => {
    const ls = linhasDe(ajuda(120, 34));
    assert.equal(ls.length, 34);
    assert.ok(ls.every(l => l.length === 120));
});

test('detalhes largos (100×30): o alvo escolhido vai para o painel da direita, com o detalhe inteiro', () => {
    const q = detalhes();
    const alvo = estado.alvos[estado.selecionado];
    assert.ok(coluna(q, 'Alvo ') >= 71 || linhasDe(q).some(l => l.slice(71).includes('Alvo ')), 'título Alvo à direita');
    assert.ok(direita(q).includes(alvo.detalhe.replace(/\s+/gu, ' ')), 'detalhe inteiro no painel');
    assert.ok(coluna(q, 'Detalhes') < 5 && linhasDe(q).some(l => /^\s*Alvos/u.test(l)), 'ficheiros e lista à esquerda');
});

test('detalhes: abaixo de 100×30 o alvo escolhido continua por baixo da lista', () => {
    const q = detalhes(99, 30);
    assert.ok(linhasDe(q).every(l => !l.slice(71).includes('Alvo ') || l.slice(0, 71).trim() === ''), 'sem painel à direita');
    assert.ok(linhasDe(q).some(l => /^\s*Alvo\s+\d+\/\d+/u.test(l)), 'bloco Alvo n/N por baixo');
});

test('detalhes largos sem alvos: uma coluna só, diz «sem alvos» uma vez e não inventa painel', () => {
    const q = limpo(detalhes(100, 30, { estado: { ...estado, alvos: [], selecionado: undefined } }));
    assert.equal(q.match(/sem alvos/gu).length, 1);
    assert.ok(!/Alvo \d/u.test(q));
});

test('detalhes largos: com a lista cortada a incerta continua à vista (regra 4) e a altura é a do terminal', () => {
    const muitos = Array.from({ length: 40 }, (_, i) => ({ nome: `UC ${i}`, estado: i === 37 ? 'incerto' : 'em mira', simbolo: i === 37 ? '▲' : '○', detalhe: `d${i}` }));
    const q = detalhes(100, 30, { estado: { ...estado, alvos: muitos, selecionado: 0 } });
    assert.match(limpo(q), /UC 37/u);
    assert.equal(linhasDe(q).length, 30);
});
