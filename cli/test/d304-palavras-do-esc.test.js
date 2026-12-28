// R310, D304 (A5 da auditoria da R306): as palavras que os rodapés usam para o Esc são um vocabulário fechado, escrito em `docs/DESIGN-CLI.md`
// («Palavras do Esc»). Uma palavra nova num rodapé, ou uma da regra que já ninguém usa, faz este teste falhar: decide-se de propósito, não por acaso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = new URL('../src/', import.meta.url);
const ler = url => readFileSync(fileURLToPath(url), 'utf8');
const doc = ler(new URL('../../docs/DESIGN-CLI.md', import.meta.url));

/** O vocabulário: palavra → o que o Esc faz. A regra escrita nos docs tem de ter exatamente estas entradas. */
const VOCABULARIO = ['volta', 'volta sem escrever', 'cancela e volta', 'cancela', 'mantém', 'pára', 'fecha', 'fechar'];

function palavrasUsadas() {
    const usadas = new Map();
    for (const f of readdirSync(dir).filter(n => n.endsWith('.js'))) {
        const t = ler(new URL(f, dir));
        for (const m of t.matchAll(/\['Esc', '([^']+)'\]/g)) usadas.set(m[1], [...(usadas.get(m[1]) ?? []), f]);
        for (const m of t.matchAll(/linha\('esc', 'Esc', '([^']+)'\)/g)) usadas.set(m[1].replace(/ a ajuda$/, ''), [...(usadas.get(m[1]) ?? []), f]);
    }
    return usadas;
}

test('os rodapés só usam palavras do vocabulário do Esc', () => {
    const usadas = palavrasUsadas();
    assert.ok(usadas.size >= 5, `o teste leu poucas palavras: ${[...usadas.keys()]}`);
    for (const [palavra, ficheiros] of usadas) assert.ok(VOCABULARIO.includes(palavra), `«Esc ${palavra}» (${ficheiros.join(', ')}) não está no vocabulário; acrescenta-a ao teste e a «Palavras do Esc» nos docs, ou usa uma que exista`);
});

test('o vocabulário não tem palavras que já ninguém usa', () => {
    const usadas = [...palavrasUsadas().keys()];
    for (const p of VOCABULARIO) assert.ok(usadas.includes(p), `«${p}» está no vocabulário mas nenhum rodapé a usa; tira-a daqui e dos docs`);
});

test('docs/DESIGN-CLI.md escreve a regra: uma linha por palavra, e diz que cancelar nunca guarda', () => {
    const i = doc.indexOf('Palavras do Esc');
    assert.ok(i >= 0, 'falta a secção «Palavras do Esc» em docs/DESIGN-CLI.md');
    const secao = doc.slice(i, i + 2500);
    for (const p of VOCABULARIO) assert.ok(secao.includes(`\`${p}\``), `a regra dos docs não explica «${p}»`);
    assert.match(secao, /nunca guarda|não guarda/);
});
