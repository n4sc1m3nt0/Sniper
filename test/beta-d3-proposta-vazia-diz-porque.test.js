'use strict';
// Beta D3 (decisão 24 da R440, U3): uma proposta vazia dizia só «Nenhuma UC com turmas e horário para propor». O motivo de cada UC existia
// (`proposta.excluidas`) mas não chegava ao ecrã. Agora cada UC de fora diz porquê, em português, e o fim diz o que fazer a seguir.
const test = require('node:test');
const assert = require('node:assert/strict');
const { linhasDoAutopiloto, frasesDeFora, MOTIVOS_DE_FORA } = require('../src/autopiloto');

const vazia = (/** @type {{ uc: string, motivo: string }[]} */ excluidas) => /** @type {any} */ ({ estado: 'vazia', lidoEm: 'x', retrato: null, caminho: null, proposta: { estado: 'vazia', procuraCompleta: true, pontuacao: 0, calendario: undefined, escolhas: [], sobreposicoes: [], retiradas: [], config: null, excluidas } });

test('D3: a proposta vazia diz, por UC, porque ficou de fora, e o que fazer a seguir', () => {
    const linhas = linhasDoAutopiloto(vazia([
        { uc: 'Análise', motivo: 'sem-horario' },
        { uc: 'Física', motivo: 'sem-pagina' },
        { uc: 'Química', motivo: 'tipo-sem-perfil' },
        { uc: 'Estatística', motivo: 'sem-turmas' }
    ]));
    const texto = linhas.join('\n');
    assert.match(linhas[0], /Nenhuma UC com turmas e horário para propor\. Nada foi escrito\./);
    assert.match(texto, /Análise: as turmas ainda não têm horário publicado/);
    assert.match(texto, /Física: não consegui ler a página da UC/);
    assert.match(texto, /Química: os códigos das turmas não seguem um formato que o sniper conheça/);
    assert.match(texto, /Estatística: a página da UC ainda não tem turmas/);
    assert.match(texto, /O que fazer:/);
    assert.match(texto, /mais perto da abertura/);
    assert.match(texto, /corre o iA outra vez/);
    assert.match(texto, /ecrã Turmas/);
    assert.doesNotMatch(texto, /sem-horario|sem-pagina|tipo-sem-perfil|sem-turmas/); // nunca o código cru
});

test('D3: o que fazer não se repete (duas UCs sem horário dão um só conselho); as UCs que não marcaste não aparecem', () => {
    const linhas = linhasDoAutopiloto(vazia([
        { uc: 'A', motivo: 'sem-horario' }, { uc: 'B', motivo: 'sem-turmas' }, { uc: 'C', motivo: 'nao-pedida' }
    ]));
    const texto = linhas.join('\n');
    assert.equal(texto.match(/mais perto da abertura/g)?.length, 1);
    assert.doesNotMatch(texto, /\bC:/);
});

test('D3: só UCs que não marcaste (códigos de --ucs que a lista não tem): diz isso, em vez de uma lista vazia', () => {
    const texto = linhasDoAutopiloto(vazia([{ uc: 'A', motivo: 'nao-pedida' }])).join('\n');
    assert.match(texto, /nenhuma das UCs pedidas está na lista/i);
});

test('D3: um motivo que o núcleo ainda não conhece aparece como «motivo desconhecido (código)», nunca some', () => {
    const texto = linhasDoAutopiloto(vazia([{ uc: 'A', motivo: 'outro-qualquer' }])).join('\n');
    assert.match(texto, /A: motivo desconhecido \(outro-qualquer\)/);
});

test('D3: numa proposta com turmas, a linha das UCs de fora usa as mesmas frases e esquece as que não marcaste', () => {
    assert.deepEqual(frasesDeFora([{ uc: 'A', motivo: 'sem-horario' }, { uc: 'B', motivo: 'nao-pedida' }]), ['A: as turmas ainda não têm horário publicado']);
    for (const m of Object.keys(MOTIVOS_DE_FORA)) assert.ok(MOTIVOS_DE_FORA[m].frase, m);
});
