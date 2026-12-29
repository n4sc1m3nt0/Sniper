import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R314 (U12c-2, D268): as regiões das teclas do rodapé do Estado. A fonte é UMA: `teclasDoRodape` (o que o rodapé desenha) e
// `regioesDoRodape` (onde cada tecla fica), provadas contra o texto que fica mesmo desenhado a 80×24, 100×30 e 120×30; numa janela sem lugar para painéis (R575) não há rodapé.
// Só as teclas que ABREM um ecrã são clicáveis; `q` (sai) e `↑↓` (escolhem) nunca (D268). Nada aqui faz um clique ter efeito.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { EcraEstado, teclasDoRodape, TECLAS_VIVAS } = await import('../src/app.js');
const { regioesDoRodape, regiaoEm } = await import('../src/regioes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const TODAS = new Set([...TECLAS_VIVAS, 't', 'e', 'i', 'a', 'c']);
const esperar = (ms = 30) => new Promise(resolver => setTimeout(resolver, ms));

/** O quadro desenhado e a linha (a partir de 1) e coluna (a partir de 1) onde o rodapé começa. */
async function desenhar({ colunas, linhas, estado, vivas = TODAS }) {
    const instancia = render(h(EcraEstado, { estado, colunas, linhas, vivas }));
    await esperar();
    const quadro = instancia.lastFrame().split('\n');
    const y = quadro.length - quadro.slice().reverse().findIndex(l => l.trim() !== '');
    const linha = quadro[y - 1];
    cleanup();
    return { linha, y, x: linha.search(/\S/) + 1 };
}

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 30]]) {
    test(`${colunas}×${linhas}: cada região cobre exatamente «tecla nome» no quadro, e só as teclas que abrem um ecrã`, async () => {
        const estado = ESTADOS_DEMO[0];
        const { linha, y, x } = await desenhar({ colunas, linhas, estado });
        const { teclas, entre } = teclasDoRodape({ janela: estado.janela, vivas: TODAS, compacto: colunas < 100, comAlvos: estado.alvos.length > 0, largura: colunas - 2, noPainel: colunas < 100 ? [] : ['e', 'r'] });
        const regioes = regioesDoRodape({ teclas, entre, x, y, largura: colunas - 2 });
        assert.ok(regioes.length >= 4, 'há teclas clicáveis');
        for (const regiao of regioes) {
            const [, nome] = teclas.find(([t]) => t === regiao.id);
            assert.equal(linha.slice(regiao.x - 1, regiao.x - 1 + regiao.largura), `${regiao.id} ${nome}`, `a região de «${regiao.id}» está onde a tecla foi desenhada`);
            assert.equal(regiao.y, y);
            assert.equal(regiao.altura, 1);
        }
        const ids = regioes.map(r => r.id);
        assert.ok(!ids.includes('Ctrl+C'), 'sair nunca por clique');
        assert.ok(!ids.includes('↑↓'), 'as setas não são clicáveis');
        assert.deepEqual(ids, teclas.map(([t]) => t).filter(t => t !== 'Ctrl+C' && t !== '↑↓' && t !== '1-7'), 'todas as que abrem um ecrã e estão desenhadas, pela ordem do rodapé');
        assert.ok(!ids.includes('a') && !ids.includes('t'), 'R325 (U15b): `t` e `a` já não são teclas do rodapé'); 
        assert.ok(ids.includes('c'), 'a `c` cabe em todos (R570)');
        const primeira = regioes[0];
        assert.equal(regiaoEm(regioes, primeira.x, y)?.id, primeira.id, 'um ponto no meio do desenho acerta na região');
    });
}

test('com todas as teclas do modelo: só as que abrem um ecrã têm região, pela ordem; sair e as setas nunca', () => {
    const todas = [['↑↓', 'alvo'], ['?', 'ajuda'], ['d', 'detalhes'], ['/', 'comandos'], ['e', 'ensaio'], ['i', 'iA'], ['t', 'turmas'], ['a', 'automação'], ['c', 'configurações'], ['Ctrl+C', 'sair (o bot continua)']];
    const regioes = regioesDoRodape({ teclas: todas, x: 2, y: 30, largura: 300 });
    assert.deepEqual(regioes.map(r => r.id), ['?', 'd', '/', 'e', 'i', 'c'], 'R325 (U15b): `t` e `a` mesmo numa lista dada não são clicáveis');
    assert.equal(regiaoEm(regioes, 2, 30), null, 'o ponto onde estaria o ↑↓ não acerta em nada');
    const ultima = regioes.at(-1);
    assert.equal(regiaoEm(regioes, ultima.x + ultima.largura, 30), null, 'o ponto onde está o q não acerta em nada');
});

test('perto da hora H as teclas que não abrem (e, t, i) não têm região', async () => {
    const estado = ESTADOS_DEMO.find(e => e.janela);
    assert.ok(estado, 'o estado de demonstração com a janela da hora H existe');
    const { y, x } = await desenhar({ colunas: 100, linhas: 30, estado });
    const { teclas, entre } = teclasDoRodape({ janela: estado.janela, vivas: TODAS, compacto: false, comAlvos: estado.alvos.length > 0, largura: 96 });
    const ids = regioesDoRodape({ teclas, x, y, largura: 96 }).map(r => r.id);
    for (const escondida of ['e', 'i']) assert.ok(!ids.includes(escondida), `«${escondida}» está escondida`);
    assert.ok(ids.includes('?'));
});

test('uma região cortada pela largura do rodapé fica só com o que se vê; a que já não aparece não existe', () => {
    const teclas = [['?', 'ajuda'], ['d', 'detalhes'], ['/', 'comandos']];
    // «? ajuda» ocupa 7 colunas, depois 2 de espaço; «d detalhes» começa na coluna 10 (x=1) e ocupa 10.
    const cortada = regioesDoRodape({ teclas, x: 1, y: 5, largura: 14 });
    assert.deepEqual(cortada.map(r => [r.id, r.x, r.largura]), [['?', 1, 7], ['d', 10, 5]], 'o «d detalhes» só mostra 5 colunas');
    assert.deepEqual(regioesDoRodape({ teclas, x: 1, y: 5, largura: 9 }).map(r => r.id), ['?'], 'sem lugar nenhum para o «d», não há região');
    assert.deepEqual(regioesDoRodape([], 1, 1), []);
    assert.deepEqual(regioesDoRodape({ teclas: undefined, x: 1, y: 1, largura: 50 }), []);
});

test('30×20: o ecrã mínimo não tem rodapé, e portanto não há regiões', async () => {
    const instancia = render(h(EcraEstado, { estado: ESTADOS_DEMO[0], colunas: 30, linhas: 20, vivas: TODAS }));
    await esperar();
    const quadro = instancia.lastFrame();
    cleanup();
    for (const nome of ['ajuda', 'detalhes', 'comandos']) assert.ok(!quadro.includes(nome), `sem «${nome}» no ecrã mínimo`);
});
