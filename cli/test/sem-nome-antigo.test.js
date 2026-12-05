// R267 (pedido do dono): o aspeto da CLI é «o aspeto» ou «o tema», sem adjetivo. O nome que ficou da mudança de estilo
// saiu dos ficheiros, dos identificadores e das opções; estes testes falham se voltar. A palavra escreve-se em pedaços
// para este ficheiro não se apanhar a si próprio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const PALAVRA = new RegExp(['t', 'a', 't', 'i', 'c'].join(''), 'i');
const PALAVRA_COM_ACENTO = new RegExp(['t', 'á', 't', 'i', 'c'].join(''), 'i');
const SRC = new URL('../src/', import.meta.url).pathname;
const TESTE = new URL('./', import.meta.url).pathname;
const RAIZ = new URL('../../', import.meta.url).pathname;
const proprio = new URL(import.meta.url).pathname;

const js = pasta => readdirSync(pasta).filter(f => f.endsWith('.js'));

test('R267: nenhum ficheiro da CLI (src e test) nem do modelo tem o nome antigo', () => {
    const nomes = [...js(SRC), ...readdirSync(TESTE), ...readdirSync(join(RAIZ, 'docs/modelo'))];
    assert.ok(nomes.length > 50, 'leu os nomes');
    for (const n of nomes) assert.ok(!PALAVRA.test(n) && !PALAVRA_COM_ACENTO.test(n), `${n} tem o nome antigo`);
});

test('R267: o código da CLI (src) não usa o nome antigo, nem em identificadores, nem em opções, nem em comentários', () => {
    for (const f of js(SRC)) {
        const texto = readFileSync(join(SRC, f), 'utf8');
        assert.ok(!PALAVRA.test(texto) && !PALAVRA_COM_ACENTO.test(texto), `${f} usa o nome antigo`);
    }
});

test('R267: nos testes da CLI o nome antigo só aparece onde se prova que a opção já não existe', () => {
    for (const f of js(TESTE)) {
        if (join(TESTE, f) === proprio) continue;
        const linhas = readFileSync(join(TESTE, f), 'utf8').split('\n');
        linhas.forEach((linha, i) => {
            if (!PALAVRA.test(linha) && !PALAVRA_COM_ACENTO.test(linha)) return;
            assert.ok(/--tatico/.test(linha) && /desconhecid/.test(`${linha}${linhas[i - 1] ?? ''}${linhas[i + 1] ?? ''}`), `${f}:${i + 1} usa o nome antigo`);
        });
    }
});

test('R267: a opção antiga já não é aceite e os ficheiros com o nome antigo já não existem', async () => {
    const { lerArgumentos } = await import('../src/entrada.js');
    assert.match(lerArgumentos(['--tatico']).erro, /desconhecido/);
    for (const f of ['ecra-tatico.js', 'tema-tatico.js', 'pecas-taticas.js', 'dados-tatico.js', 'dados-tatico-real.js']) {
        assert.equal(existsSync(join(SRC, f)), false, `${f} voltou`);
    }
});
