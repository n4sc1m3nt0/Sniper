import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { semMoldura } from './ajudas/sem-moldura.js';

// C5.5i-2a (AC-U8, R390): as linhas quebradas ficam alinhadas. Dois defeitos da auditoria da R369: (1) na lista de passos das boas-vindas a segunda linha de «Conta»
// começava na coluna 1, debaixo do marcador e não da descrição; (2) no parágrafo do autopiloto a linha seguinte começava por um espaço a mais, porque o `wrap` do Ink
// deixa o espaço onde a linha anterior enche exatamente. A correção parte o texto por nós (`quebrarEmLinhas`, em `pecas.js`) e desenha cada linha à parte.
// A ajuda («Rato clica…», o terceiro sítio da AC-U8) é da C5.5i-2b.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const pecas = await import('../src/pecas.js');
const { EcraBoasVindas } = await import('../src/ecra-arranque.js');
const { EcraAutopiloto } = await import('../src/ecra-autopiloto.js');

const semCor = q => semMoldura(q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, ''));
const linhasDe = q => semCor(q).split('\n');
const nada = { existe: false, utilizador: false, palavraPasse: false };
const vindas = (colunas, linhas) => linhasDe(render(h(EcraBoasVindas, { modo: 'simulacao', hora: '14:32', credenciais: nada, turmasPorEscolher: 5, colunas, linhas })).lastFrame());
const MANUAL = [{ tecla: 'c', nome: 'Configurações' }, { tecla: 't', nome: 'Turmas' }, { tecla: 'a', nome: 'Automação' }];
const aviso = (colunas, linhas, detalhes) => linhasDe(render(h(EcraAutopiloto, { modo: 'simulacao', hora: '14:32', colunas, linhas, fase: 'aviso', texto: '', cursor: 0, manual: MANUAL, detalhes })).lastFrame());

test('quebrarEmLinhas: quebra nos espaços, nunca começa nem acaba uma linha com espaço, mesmo quando a linha enche exatamente', () => {
    assert.deepEqual(pecas.quebrarEmLinhas('um dois três', 8), ['um dois', 'três']);
    assert.deepEqual(pecas.quebrarEmLinhas('aaa bbb ccc', 7), ['aaa bbb', 'ccc'], 'a linha enche (7 de 7): o espaço não passa para a seguinte');
    assert.deepEqual(pecas.quebrarEmLinhas('aaa bbb ccc', 11), ['aaa bbb ccc']);
    assert.deepEqual(pecas.quebrarEmLinhas('abcdefghij', 4), ['abcd', 'efgh', 'ij'], 'uma palavra maior que a largura parte-se');
    assert.deepEqual(pecas.quebrarEmLinhas('', 10), ['']);
    assert.deepEqual(pecas.quebrarEmLinhas('  a   b  ', 10), ['a b'], 'espaços a mais não contam');
    assert.deepEqual(pecas.quebrarEmLinhas('abc', 0), ['a', 'b', 'c'], 'largura inválida conta como 1');
});

test('quebrarEmLinhas: para todas as larguras, cada linha cabe, não tem espaços nas pontas e as palavras seguem na mesma ordem', () => {
    const texto = 'Agora só escreve o auth.json da sessão. Depois, cada escrita (o config.json, o modo no .env, a automação do computador) pede um «sim» próprio.';
    for (let largura = 1; largura <= 160; largura++) {
        const linhas = pecas.quebrarEmLinhas(texto, largura);
        for (const l of linhas) {
            assert.ok([...l].length <= largura, `largura ${largura}: «${l}» não cabe`);
            assert.equal(l, l.trim(), `largura ${largura}: «${l}» tem espaços nas pontas`);
        }
        if (largura >= 40) assert.equal(linhas.join(' '), texto, `largura ${largura}: o texto muda`);
        else assert.equal(linhas.join('').replace(/\s/gu, ''), texto.replace(/\s/gu, ''), `largura ${largura}: perdem-se letras`);
    }
});

test('boas-vindas: a segunda linha da descrição fica debaixo da descrição, não debaixo do marcador (80×24 e 100×30)', () => {
    for (const [c, l, passo, inicio, resto] of [[80, 24, 'Conta', 'O teu utilizador', 'neste computador.'], [100, 30, 'Ensaio', 'Um ensaio', 'sem gravar nada.'], [100, 30, 'Conta', 'O teu utilizador', 'guardados só neste computador.']]) {
        const q = vindas(c, l);
        const i = q.findIndex(x => x.includes(inicio)); // a linha do passo (a barra de passos também diz «${passo}»)
        assert.ok(i >= 0 && q[i].includes(passo), `${c}×${l}: sem o passo ${passo}`);
        const coluna = q[i].indexOf(inicio);
        assert.ok(coluna > 3, `${c}×${l}: a descrição de ${passo} não começa depois do nome`);
        assert.equal(q[i + 1].indexOf(resto), coluna, `${c}×${l}: «${resto}» devia começar na coluna ${coluna} (a da descrição); a linha é «${q[i + 1]}»`);
    }
});

test('boas-vindas: cada passo continua com a sua descrição inteira e os passos de uma só linha não ganham linhas a mais', () => {
    const q = vindas(100, 30);
    const colado = q.join(' ').replace(/\s+/gu, ' ');
    assert.match(colado, /Conta O teu utilizador e palavra-passe do InforEstudante, guardados só neste computador\. ○ Turmas Escolher as turmas de cada grupo da proposta\. ○ Ensaio Um ensaio que entra no site real com a tua conta, sem gravar nada\. ○ Pronto Voltas ao ecrã de estado quando quiseres\./u);
    const turmas = q.findIndex(x => x.includes('Escolher as turmas'));
    assert.ok(turmas >= 0);
    assert.match(q[turmas + 1], /Ensaio/u, 'a descrição de Turmas cabe numa linha: a seguir vem logo o Ensaio');
});

test('autopiloto: nenhuma linha começa por um espaço a mais, em nenhuma largura entre 80 e 130, com e sem detalhes', () => {
    for (const detalhes of [true, false]) {
        for (let colunas = 80; colunas <= 130; colunas++) {
            for (const linhas of [24, 30]) {
                for (const l of aviso(colunas, linhas, detalhes)) {
                    assert.doesNotMatch(l, /^ {2}\S/u, `${colunas}×${linhas}, detalhes=${detalhes}: «${l}» começa por dois espaços`);
                }
            }
        }
    }
});

test('autopiloto: o parágrafo dos detalhes fica inteiro e na mesma ordem, em várias larguras', () => {
    const paragrafo = 'Agora só escreve o auth.json da sessão. Depois, cada escrita (o config.json, o modo no .env, a automação do computador, a gravação real) pede um «sim» próprio. Recusa se o agendador estiver ativo.';
    for (const colunas of [80, 81, 90, 100, 120]) {
        const colado = aviso(colunas, 24, true).join(' ').replace(/\s+/gu, ' ');
        assert.ok(colado.includes(paragrafo), `${colunas} colunas: o parágrafo mudou: ${colado}`);
    }
});
