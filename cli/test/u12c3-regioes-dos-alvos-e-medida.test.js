import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R315 (U12c-3, D268): as linhas da lista de alvos como regiões clicáveis, e a medida REAL do ecrã. O `EcraEstado` mede a lista e o rodapé
// depois de desenhar (`posicaoAbsoluta`) e entrega as regiões em `aoMedirRegioes`; a `App` guarda-as e passa-as ao `aoRato` (2.º argumento).
// Tudo provado contra o quadro desenhado a 80×24, 100×30 e 120×30. Nada aqui faz um clique ter efeito (U12d): só se sabe ONDE cada coisa está.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { EcraEstado, App, TECLAS_VIVAS, teclasDoRodape } = await import('../src/app.js');
const { regioesDosAlvos, regiaoEm } = await import('../src/regioes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const TODAS = new Set([...TECLAS_VIVAS, 't', 'e', 'i', 'a', 'c']);
const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));

/** Desenha o estado e devolve o quadro e as últimas regiões medidas. */
async function desenhar({ colunas, linhas, estado }) {
    const medidas = [];
    const instancia = render(h(EcraEstado, { estado, colunas, linhas, vivas: TODAS, aoMedirRegioes: r => medidas.push(r) }));
    await esperar();
    const quadro = instancia.lastFrame().split('\n');
    return { quadro, medidas, instancia };
}

test('regioesDosAlvos: uma região de uma linha por alvo, uma por baixo da outra, todas com a largura da lista', () => {
    const regioes = regioesDosAlvos({ quantidade: 3, x: 4, y: 9, largura: 50 });
    assert.deepEqual(regioes.map(r => [r.id, r.x, r.y, r.largura, r.altura]), [['alvo:0', 4, 9, 50, 1], ['alvo:1', 4, 10, 50, 1], ['alvo:2', 4, 11, 50, 1]]);
    assert.equal(regiaoEm(regioes, 10, 10)?.id, 'alvo:1');
    assert.equal(regiaoEm(regioes, 10, 12), null, 'a linha a seguir à última já não é alvo');
});

test('regioesDosAlvos: sem alvos, com medida inválida ou sem largura não há regiões e nada lança', () => {
    assert.deepEqual(regioesDosAlvos({ quantidade: 0, x: 1, y: 1, largura: 50 }), []);
    assert.deepEqual(regioesDosAlvos({ quantidade: 3, x: Number.NaN, y: 1, largura: 50 }), []);
    assert.deepEqual(regioesDosAlvos({ quantidade: 3, x: 1, y: 1, largura: 0 }), []);
    assert.deepEqual(regioesDosAlvos({ quantidade: -2, x: 1, y: 1, largura: 9 }), []);
    assert.deepEqual(regioesDosAlvos(undefined), []);
    assert.deepEqual(regioesDosAlvos({}), []);
});

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 30]]) {
    test(`${colunas}×${linhas}: cada região de alvo cobre a linha onde o alvo foi desenhado, e a do rodapé a tecla`, async () => {
        const estado = ESTADOS_DEMO[0];
        const { quadro, medidas } = await desenhar({ colunas, linhas, estado });
        const regioes = medidas.at(-1);
        assert.ok(Array.isArray(regioes), 'o ecrã entregou as regiões medidas');
        const dosAlvos = regioes.filter(r => r.id.startsWith('alvo:'));
        assert.equal(dosAlvos.length, estado.alvos.length, 'uma região por alvo');
        estado.alvos.forEach((alvo, i) => {
            const regiao = dosAlvos[i];
            assert.equal(regiao.id, `alvo:${i}`);
            const linha = quadro[regiao.y - 1];
            const curto = [alvo.nome, { 'Álgebra Linear': 'AL', 'Programação II': 'PII', 'Bases de Dados': 'BD', 'Redes de Computadores': 'RC', 'Sistemas Operativos': 'SO' }[alvo.nome]]; // sem largura para o nome, a sigla
            assert.ok(curto.some(n => linha.includes(` ${n} `)), `a linha ${regiao.y} é a do alvo ${i + 1} («${alvo.nome}»)`);
            const dentro = linha.slice(regiao.x - 1, regiao.x - 1 + regiao.largura);
            assert.ok(curto.some(n => dentro.includes(` ${n} `)), 'o nome do alvo está dentro da região');
            assert.match(dentro, new RegExp(`^[▌ ]${alvo.simbolo} `), 'a região começa na primeira coluna da linha do alvo (a marca ▌ ou o espaço), nem uma coluna antes nem depois');
            assert.equal(regiao.altura, 1);
            assert.equal(regiaoEm(regioes, regiao.x + 2, regiao.y)?.id, regiao.id, 'um ponto na linha acerta nela');
        });
        const ys = dosAlvos.map(r => r.y);
        assert.deepEqual(ys, ys.map((_, i) => ys[0] + i), 'linhas seguidas');
        const rodape = regioes.filter(r => !/^(?:alvo|painel|controlo):/.test(r.id));
        const y = quadro.length - quadro.slice().reverse().findIndex(l => l.trim() !== '');
        const { teclas } = teclasDoRodape({ janela: estado.janela, vivas: TODAS, compacto: colunas < 100, comAlvos: true, largura: colunas - 2, noPainel: colunas < 100 ? [] : ['e', 'r'] });
        assert.deepEqual(rodape.map(r => r.id), teclas.map(([t]) => t).filter(t => t !== 'Ctrl+C' && t !== '↑↓' && t !== '1-7'), 'as teclas clicáveis, pela ordem do rodapé');
        for (const regiao of rodape) {
            const [, nome] = teclas.find(([t]) => t === regiao.id);
            assert.equal(regiao.y, y, 'na linha do rodapé');
            assert.equal(quadro[y - 1].slice(regiao.x - 1, regiao.x - 1 + regiao.largura), `${regiao.id} ${nome}`);
        }
        assert.ok(dosAlvos.at(-1).y < y, 'a lista fica acima do rodapé');
        cleanup();
    });
}

test('sem alvos (sem-dados): só há regiões do rodapé', async () => {
    const estado = ESTADOS_DEMO.find(e => e.id === 'sem-dados');
    assert.equal(estado.alvos.length, 0);
    const { medidas } = await desenhar({ colunas: 100, linhas: 30, estado });
    const ids = medidas.at(-1).map(r => r.id);
    assert.ok(ids.length > 0 && ids.every(id => !id.startsWith('alvo:')), 'só o rodapé');
    cleanup();
});

test('60×20: pequeno demais, não há nada clicável e o ecrã entrega a lista vazia', async () => {
    const { medidas } = await desenhar({ colunas: 60, linhas: 20, estado: ESTADOS_DEMO[0] });
    assert.deepEqual(medidas.at(-1), []);
    cleanup();
});

test('ao mudar o estado, as regiões acompanham (o número de alvos e a posição)', async () => {
    const { medidas, instancia } = await desenhar({ colunas: 100, linhas: 30, estado: ESTADOS_DEMO[0] });
    const antes = medidas.at(-1).filter(r => r.id.startsWith('alvo:')).length;
    const reduzido = { ...ESTADOS_DEMO[0], alvos: ESTADOS_DEMO[0].alvos.slice(0, 2), selecionado: 0 };
    instancia.rerender(h(EcraEstado, { estado: reduzido, colunas: 100, linhas: 30, vivas: TODAS, aoMedirRegioes: r => medidas.push(r) }));
    await esperar();
    const depois = medidas.at(-1).filter(r => r.id.startsWith('alvo:')).length;
    assert.ok(antes > 2);
    assert.equal(depois, 2, 'só as duas linhas que ainda existem');
    cleanup();
});

test('a App entrega ao aoRato, com o evento, as regiões medidas (alvos e rodapé); sem efeito nenhum nos ecrãs', async () => {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const recebidos = [];
    const instancia = render(h(App, { rato, aoRato: (evento, regioes) => recebidos.push({ evento, regioes }) }));
    await esperar();
    const antes = instancia.lastFrame();
    const evento = { tipo: 'carrega', botao: 'esquerdo', x: 5, y: 1, shift: false, alt: false, ctrl: false };
    ouvinte(evento);
    await esperar();
    assert.equal(recebidos.length, 1);
    assert.deepEqual(recebidos[0].evento, evento);
    const ids = recebidos[0].regioes.map(r => r.id);
    assert.ok(ids.includes('alvo:0'), 'a primeira linha da lista');
    assert.ok(ids.includes('?') && ids.includes('d'), 'as teclas do rodapé');
    assert.ok(!ids.includes('Ctrl+C') && !ids.includes('↑↓'), 'sair e as setas nunca');
    assert.equal(instancia.lastFrame(), antes, 'o clique não mudou nada no ecrã (U12d)');
    cleanup();
});

test('abrindo outro ecrã por cima (a ajuda), o Estado fecha e a App já não entrega regiões; ao voltar, entrega-as de novo', async () => {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const recebidos = [];
    const instancia = render(h(App, { rato, aoRato: (evento, regioes) => recebidos.push(regioes) }));
    await esperar();
    const evento = { tipo: 'carrega', botao: 'esquerdo', x: 5, y: 1, shift: false, alt: false, ctrl: false };
    instancia.stdin.write('?');
    await esperar();
    ouvinte(evento);
    instancia.stdin.write('?');
    await esperar();
    ouvinte(evento);
    await esperar();
    assert.deepEqual(recebidos[0], [], 'com a ajuda aberta nada do Estado é clicável');
    assert.ok(recebidos[1].some(r => r.id === 'alvo:0'), 'fechada a ajuda, as regiões voltam');
    cleanup();
});
