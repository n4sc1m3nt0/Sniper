import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';

// C5.5j-3a (AC-U9, D385 a D388, R398): os nomes `config.json` e `auth.json` deixam de aparecer no texto principal do iA (autopiloto) e das Configurações
// e passam a ver-se nos Detalhes («d» no Estado), que são os detalhes técnicos. Fica de fora, de propósito: a frase do bloco «mais detalhes» do iA (a2/a3, que se
// abre com `d`), que é ela própria um detalhe técnico, e as linhas que vêm do script (`resumoDaProposta`), que a CLI só repassa. A j-3b trata do resto.
// O texto novo é um RASCUNHO para o dono rever (D387): estes testes fixam o SÍTIO dos nomes, não as palavras.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, '');
const semComentarios = texto => texto.split('\n').map(l => l.replace(/\s\/\/.*$/u, '')).filter(l => !l.trimStart().startsWith('//') && !l.trimStart().startsWith('*') && !l.trimStart().startsWith('/*')).join('\n');
const codigo = f => semComentarios(readFileSync(new URL(f, import.meta.url), 'utf8'));
const NOMES = /config\.json|auth\.json|config\.proposto\.json/u;
const frasesComOsNomes = f => codigo(f).split('\n').filter(l => /['"`][^'"`]*(config\.json|auth\.json|config\.proposto\.json)[^'"`]*['"`]/u.test(l));
const CRED = { utilizador: true, palavraPasse: true };
const config = (extra = {}, colunas = 100, linhas = 30) => semCor(render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: CRED, comAutomacao: true, comTurmas: true, colunas, linhas, ...extra })).lastFrame());
const detalhes = (colunas = 100, linhas = 30) => semCor(render(h(EcraDetalhes, { estado: { ...ESTADOS_DEMO[0] }, colunas, linhas })).lastFrame());

test('o autopiloto: só a frase do bloco «mais detalhes» (a3) diz auth.json e config.json', () => {
    const linhas = frasesComOsNomes('../src/ecra-autopiloto.js');
    assert.equal(linhas.length, 1, `frases com os nomes: ${JSON.stringify(linhas.map(l => l.trim().slice(0, 80)))}`);
    assert.match(linhas[0], /paragrafo\('a3', T\.secundario, 'Agora só escreve/u);
});

test('as Configurações: nenhuma frase escrita no código diz config.json', () => {
    assert.deepEqual(frasesComOsNomes('../src/ecra-configuracoes.js').map(l => l.trim().slice(0, 100)), []);
});

for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
    test(`${colunas}×${linhas}: nenhuma linha das Configurações (nota, aviso, painel) diz config.json`, () => {
        for (const extra of [{}, { aviso: 'horaH' }, { aviso: 'modo' }, ...[0, 1, 2, 3, 4].map(cursor => ({ cursor }))]) {
            assert.doesNotMatch(config(extra, colunas, linhas), NOMES);
        }
    });
}

test('as Configurações continuam a dizer onde se muda a hora H (nos detalhes técnicos, d no Estado)', () => {
    assert.match(config({ aviso: 'horaH' }), /detalhes/u); // a frase quebra-se em linhas, por isso aqui só a palavra; a frase inteira confere-se na fonte
    assert.match(config({ cursor: 2 }), /detalhes/u);
    const fonte = codigo('../src/ecra-configuracoes.js');
    assert.equal(fonte.match(/detalhes técnicos \(d no Estado\)/gu)?.length, 4, 'o aviso do modo e o da hora H, e a nota (com e sem o iA, desde a beta D4)');
});

for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
    test(`${colunas}×${linhas}: os Detalhes mostram config.json e auth.json`, () => {
        const q = detalhes(colunas, linhas);
        assert.match(q, /config\.json/u);
        assert.match(q, /auth\.json/u);
    });
}
