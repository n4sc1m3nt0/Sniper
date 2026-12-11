import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// C5.5j-3b (AC-U9, D385 a D389, R399): o `config.json`, o `auth.json` e o `config.proposto.json` deixam de aparecer nas frases do configurar, do ensaio e de escolher
// turmas. Ficam, de propósito, as duas frases do bloco «mais detalhes» (a3, aberto com `d`) do configurar e do ensaio, que são um detalhe técnico; os nomes
// continuam a ver-se nos Detalhes (j-3a). O texto novo é um RASCUNHO para o dono rever (D387): o teste fixa o SÍTIO dos nomes, não as palavras.
const semComentarios = texto => texto.split('\n').map(l => l.replace(/\s\/\/.*$/u, '')).filter(l => !/^\s*(\/\/|\*|\/\*)/u.test(l)).join('\n');
const codigo = f => semComentarios(readFileSync(new URL(f, import.meta.url), 'utf8'));
const frasesComOsNomes = f => codigo(f).split('\n').filter(l => /['"`][^'"`]*(config\.json|auth\.json|config\.proposto\.json)[^'"`]*['"`]/u.test(l)).map(l => l.trim());

test('o configurar: só a frase a3 («mais detalhes») diz os nomes', () => {
    const l = frasesComOsNomes('../src/ecra-configurar.js');
    assert.equal(l.length, 1, JSON.stringify(l));
    assert.match(l[0], /linha\('a3'/u);
});

test('o ensaio: só a frase a3 («mais detalhes») diz os nomes', () => {
    const l = frasesComOsNomes('../src/ecra-ensaio.js');
    assert.equal(l.length, 1, JSON.stringify(l));
    assert.match(l[0], /linha\('a3'/u);
});

test('escolher turmas: nenhuma frase escrita no código diz os nomes', () => {
    assert.deepEqual(frasesComOsNomes('../src/ecra-escolher-turmas.js'), []);
});

test('escolher turmas e o configurar continuam a dizer que a configuração real não é tocada', () => {
    assert.match(codigo('../src/ecra-escolher-turmas.js'), /A configuração não foi tocada/u);
    assert.match(codigo('../src/ecra-configurar.js'), /A configuração não foi alterada e nada foi inscrito/u);
});
