import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// C5.5f (AC-U6, R380): abaixo de 80×24 o ecrã não diz só «Precisa de 80×24»: diz também como sair («Ctrl+C, duas vezes, sai»)
// e, abaixo de 40 colunas, onde o fundo pintado e o recuo só atrapalham, passa a texto simples (sem cores, sem recuo).
// R569 (D503): só o Ctrl+C sai, em todos os ecrãs.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { PequenoDemais, LARGURA_DO_TEXTO_SIMPLES } = await import('../src/pecas.js');
const { EcraEstado, acaoDaTecla } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const SEM_ESCAPES = /\u001B\[[0-9;]*m/gu;
const desenhar = (colunas, linhas, extra = {}) => render(h(PequenoDemais, { colunas, linhas, ...extra })).lastFrame();
const limpo = quadro => quadro.replace(SEM_ESCAPES, '');

test('o limiar do texto simples são 40 colunas', () => {
    assert.equal(LARGURA_DO_TEXTO_SIMPLES, 40);
});

test('de 40 colunas para cima, o aviso diz o tamanho e «Ctrl+C, duas vezes, sai», e continua pintado', () => {
    for (const [c, l] of [[79, 24], [80, 23], [70, 20], [40, 10]]) {
        const q = desenhar(c, l);
        assert.match(limpo(q), /Precisa de 80×24/, `${c}×${l}`);
        assert.match(limpo(q), /Ctrl\+C, duas vezes, sai/, `${c}×${l}`);
        assert.match(q, /\u001B\[[0-9;]*48;2;/u, `${c}×${l}: o fundo do tema continua pintado`);
    }
});

test('abaixo de 40 colunas é texto simples: sem nenhum escape de cor, e com a saída à vista', () => {
    for (const [c, l] of [[39, 10], [30, 8], [20, 6]]) {
        const q = desenhar(c, l);
        assert.doesNotMatch(q, /\u001B\[/u, `${c}×${l}: nem cores nem fundo`);
        assert.match(q, /Precisa de 80×24/, `${c}×${l}`);
        const junto = q.split('\n').map(x => x.trim()).join(' ').replace(/\s+/g, ' ');
        assert.match(junto, /Ctrl\+C, duas vezes, sai/, `${c}×${l}`);
        assert.ok(q.split('\n').every(x => x.length <= c), `${c}×${l}: nenhuma linha passa da largura`);
    }
});

test('o estado a 70×20 e a 30×10 mostra a saída, e o `q` não faz nada', () => {
    const estado = ESTADOS_DEMO[0];
    assert.match(limpo(render(h(EcraEstado, { estado, colunas: 70, linhas: 20 })).lastFrame()), /Ctrl\+C, duas vezes, sai/);
    const pequeno = render(h(EcraEstado, { estado, colunas: 30, linhas: 10 })).lastFrame();
    assert.doesNotMatch(pequeno, /\u001B\[/u);
    assert.match(pequeno.split('\n').map(x => x.trim()).join(' '), /Ctrl\+C, duas vezes, sai/);
    assert.equal(acaoDaTecla({ tecla: 'q', chave: {}, ecra: null }), null);
});
