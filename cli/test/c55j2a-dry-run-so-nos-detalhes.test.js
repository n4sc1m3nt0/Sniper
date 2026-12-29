import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// C5.5j-2a (AC-U9, D385 a D388, R396): o nome `DRY_RUN` deixa de aparecer no texto principal das Configurações (linha de nota, aviso do Enter e painel da direita)
// e passa a ver-se só nos Detalhes («d» no Estado), que são os detalhes técnicos. O texto novo é um RASCUNHO para o dono rever (D387): estes testes fixam o
// SÍTIO onde o nome está e onde não está, não as palavras do rascunho, para a revisão não os partir.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => semMoldura(q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, ''));
const CRED = { utilizador: true, palavraPasse: true };
const config = (extra = {}, colunas = 100, linhas = 30) => semCor(render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: CRED, comAutomacao: true, comTurmas: true, colunas, linhas, ...extra })).lastFrame());
const detalhes = (modo, colunas = 100, linhas = 30) => semCor(render(h(EcraDetalhes, { estado: { ...ESTADOS_DEMO[0], modo }, colunas, linhas })).lastFrame());

for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
    test(`${colunas}×${linhas}: nenhuma linha das Configurações (nota, aviso, painel) diz DRY_RUN`, () => {
        for (const aviso of [null, 'modo', 'horaH']) {
            for (let cursor = 0; cursor < 5; cursor++) {
                for (const modo of ['simulacao', 'gravacao']) {
                    const q = config({ cursor, aviso, modo }, colunas, linhas);
                    assert.doesNotMatch(q, /DRY_RUN/u, `cursor ${cursor}, aviso ${aviso}, modo ${modo}`);
                }
            }
        }
    });
}

/** O que o painel da opção escolhida diz: é o da esquerda, na fila de baixo. */
const junto = q => q.split('\n').map(l => [...l].slice(0, 49).join('').trim()).join(' ').replace(/\s+/gu, ' ');
test('a nota do fundo e o aviso do Enter no modo mandam para os detalhes técnicos (d no Estado)', () => {
    assert.match(junto(config({ cursor: 1 })), /detalhes técnicos/u, 'a nota do fundo');
    assert.match(junto(config({ cursor: 1, aviso: 'modo' })), /Modo: só para ver.*detalhes técnicos/u, 'o aviso do Enter');
});

const direita = junto; // o painel parte as frases em linhas: junta-as

test('o painel da opção «Modo» diz o que o modo faz e manda para os detalhes técnicos', () => {
    assert.match(direita(config({ cursor: 1 })), /Em simulação nunca grava no site\./u);
    assert.match(direita(config({ cursor: 1, modo: 'gravacao' })), /Grava no site a sério\./u);
    assert.match(direita(config({ cursor: 1 })), /mudam-se à mão; os detalhes técnicos/u);
});

for (const modo of ['simulacao', 'gravacao']) {
    for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
        test(`${colunas}×${linhas}: os Detalhes têm a linha «modo» com o DRY_RUN (${modo})`, () => {
            const q = detalhes(modo, colunas, linhas);
            const l = q.split('\n').find(x => /^\s*modo\s/u.test(x));
            assert.ok(l, `sem a linha «modo»:\n${q}`);
            assert.match(l, /DRY_RUN/u);
            assert.match(l, /\.env/u);
            assert.match(l, modo === 'gravacao' ? /false/u : /true/u, 'diz o valor que corresponde ao modo');
        });
    }
}

test('os Detalhes continuam a mostrar os três ficheiros, a hora da leitura e os alvos (a linha nova não os empurra para fora)', () => {
    const q = detalhes('simulacao', 100, 30);
    for (const p of [/estado\s/u, /agendador\s/u, /registo\s/u, /lido às/u, /Alvos/u]) assert.match(q, p);
    assert.match(q, new RegExp(ESTADOS_DEMO[0].alvos[0].nome, 'u'));
});
