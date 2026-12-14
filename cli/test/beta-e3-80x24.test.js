import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Beta E3 (decisão 24 da R440, U11): a 80×24, a medida mais comum, a ajuda cortava frases a meio («quando o bot verifica o que precis…», «nunca conta…»)
// e o rodapé do estado perdia sempre o «c configurações» (R181, D188: não cabia com «q sair (o bot continua)»). Desde a E1 o «q» só diz «(o bot continua)»
// com o bot a correr; sem bot (o aluno novo, que é quem precisa das configurações) o «c» cabe, e passa a aparecer sempre que cabe.
process.env.FORCE_COLOR = '0';
const { render } = await import('ink-testing-library');
const { EcraEstado, TECLAS_VIVAS, teclasDoRodape } = await import('../src/app.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 't', 'a', 'c']);
const BASE = ESTADOS_DEMO.find(e => !e.janela);
const ultima = q => q.split('\n').filter(l => l.trim()).at(-1);

test('U11: a ajuda a 80×24 não corta nenhuma frase (nenhum «…») e continua com 24 linhas', () => {
    for (const teclas of [VIVAS, new Set(TECLAS_VIVAS)]) {
        for (const janela of [null, BASE.janela ?? null]) {
            const q = semCor(render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas: 80, linhas: 24, teclas, janela })).lastFrame());
            assert.equal(q.split('\n').length, 24);
            assert.doesNotMatch(q, /…/u, q);
            assert.match(q, /T-60, T-10 e T-2/u);
            assert.match(q, /nunca conta como certo\)/u);
        }
    }
});

test('U11: o estado a 80×24 sem bot a correr mostra «c configurações» no rodapé, inteiro', () => {
    const q = semCor(render(h(EcraEstado, { estado: { ...BASE, botACorrer: false }, vivas: VIVAS, colunas: 80, linhas: 24 })).lastFrame());
    const rodape = ultima(q);
    assert.match(rodape, /c configurações/u, rodape);
    assert.match(rodape, /q sair$/u, rodape);
    assert.doesNotMatch(rodape, /…/u);
});

test('U11: com o bot a correr, a 80 colunas, o «q sair (o bot continua)» fica inteiro e o «c» sai (está na ajuda); com largura, volta', () => {
    const q = semCor(render(h(EcraEstado, { estado: { ...BASE, botACorrer: true }, vivas: VIVAS, colunas: 80, linhas: 24 })).lastFrame());
    const rodape = ultima(q);
    assert.match(rodape, /q sair \(o bot continua\)$/u, rodape);
    assert.doesNotMatch(rodape, /c configurações/u);
    const largo = teclasDoRodape({ vivas: VIVAS, compacto: true, comAlvos: true, largura: 120, botACorrer: true }).teclas.map(([t]) => t);
    assert.ok(largo.includes('c'), 'no compacto largo o «c» cabe');
});

test('U11: o rodapé nunca passa da largura, em nenhuma combinação', () => {
    const tamanho = teclas => teclas.reduce((n, [t, nome]) => n + t.length + 1 + nome.length + 2, 0) - 2;
    for (const largura of [60, 70, 76, 78, 96, 116]) for (const compacto of [true, false]) for (const botACorrer of [true, false]) for (const comAlvos of [true, false]) {
        const { teclas } = teclasDoRodape({ vivas: VIVAS, compacto, comAlvos, largura, botACorrer });
        if (largura >= 76) assert.ok(tamanho(teclas) <= largura, `${largura} ${compacto} ${botACorrer} ${comAlvos}: ${tamanho(teclas)}`);
        assert.ok(teclas.some(([t]) => t === 'q'), 'a saída nunca sai do rodapé');
    }
});
