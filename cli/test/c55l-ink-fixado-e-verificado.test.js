import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { Text, useInput } from 'ink';

// C5.5l (AC-U13, R393): `fonte-do-rato.js` assenta em duas coisas do Ink 8 que não são API pública: o Ink lê o stdin com `stdin.read()` em ciclo (por isso a fonte
// substitui `read`) e descarta as sequências do rato (`isCompleteControlSequence`, em `ink/build/components/App.js`). Uma atualização do Ink pode quebrar isto em silêncio.
// Este teste é o alarme: falha, com a lista do que reverificar, quando a versão do Ink instalada, a fixada ou a do lockfile deixa de ser a verificada. Corre no CI
// (`npm --prefix cli ci` instala o que o lockfile diz). Para atualizar o Ink DE PROPÓSITO: muda `INK_VERIFICADO` aqui, em `package.json` e no lockfile, e antes
// disso corre `u12b-rato-chega-a-app.test.js` e experimenta o rato num terminal a sério (isso é do dono, não se marca daqui).
const INK_VERIFICADO = '8.0.0';
const REVERIFICAR = `Reverifica: (1) \`cli/test/u12b-rato-chega-a-app.test.js\` com o Ink novo; (2) o rato num terminal a sério (clique, roda, e que nenhuma sequência vira teclas); (3) se o Ink ainda lê o stdin com \`stdin.read()\` e descarta o rato (\`isCompleteControlSequence\`, \`ink/build/components/App.js\`). Só depois muda \`INK_VERIFICADO\` aqui, \`cli/package.json\` e \`cli/package-lock.json\`.`;

const lerJson = url => JSON.parse(readFileSync(fileURLToPath(url), 'utf8'));
const instalado = lerJson(new URL('../node_modules/ink/package.json', import.meta.url));
const pacote = lerJson(new URL('../package.json', import.meta.url));
const bloqueio = lerJson(new URL('../package-lock.json', import.meta.url));

test('o Ink instalado é exatamente o verificado', () => {
    assert.equal(instalado.version, INK_VERIFICADO, `o Ink instalado é ${instalado.version} e o verificado é ${INK_VERIFICADO}. ${REVERIFICAR}`);
});

test('o `package.json` fixa o Ink numa versão exata (sem ^, ~ nem intervalos) e é a verificada', () => {
    const pedido = pacote.dependencies?.ink;
    assert.ok(pedido, 'o `ink` não está nas dependências de `cli/package.json`');
    assert.match(pedido, /^\d+\.\d+\.\d+$/u, `«${pedido}» não é uma versão exata: um intervalo deixa o Ink mudar sem ninguém ver`);
    assert.equal(pedido, INK_VERIFICADO, `o \`package.json\` pede ${pedido} e o verificado é ${INK_VERIFICADO}. ${REVERIFICAR}`);
});

test('o lockfile guarda a mesma versão do Ink, a pedida e a resolvida', () => {
    assert.equal(bloqueio.packages?.['']?.dependencies?.ink, INK_VERIFICADO, `o lockfile pede o Ink ${bloqueio.packages?.['']?.dependencies?.ink}. ${REVERIFICAR}`);
    assert.equal(bloqueio.packages?.['node_modules/ink']?.version, INK_VERIFICADO, `o lockfile resolve o Ink ${bloqueio.packages?.['node_modules/ink']?.version}. ${REVERIFICAR}`);
});

test('o ficheiro do Ink de que a fonte do rato depende existe (se o Ink mudar de sítio, isto diz-se logo)', () => {
    const app = new URL('../node_modules/ink/build/components/App.js', import.meta.url);
    assert.ok(existsSync(fileURLToPath(app)), `já não existe \`ink/build/components/App.js\`. ${REVERIFICAR}`);
});

test('o Ink instalado lê o stdin com `read()`, que é o que a fonte do rato substitui', async () => {
    process.env.FORCE_COLOR = '3';
    const { render, cleanup } = await import('ink-testing-library');
    const teclas = [];
    function Sonda() { useInput(tecla => { teclas.push(tecla); }); return h(Text, null, 'sonda'); }
    const instancia = render(h(Sonda));
    let leituras = 0;
    const lerOriginal = instancia.stdin.read;
    instancia.stdin.read = (...args) => { leituras++; return lerOriginal.apply(instancia.stdin, args); };
    try {
        instancia.stdin.write('a');
        await new Promise(resolver => setTimeout(resolver, 30));
        assert.ok(leituras >= 1, `o Ink não chamou \`stdin.read()\`: a fonte do rato já não vê o que chega. ${REVERIFICAR}`);
        assert.deepEqual(teclas, ['a']);
    } finally { instancia.stdin.read = lerOriginal; cleanup(); }
});
