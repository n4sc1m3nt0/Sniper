import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R317 (U12c-4b, D268): as regiões das linhas da lista de alvos nos Detalhes, medidas depois de desenhar. O id leva o índice REAL do alvo
// na lista do estado (`alvo:N`), mesmo quando a lista está cortada e as incertas sobem à vista; a linha «… mais N» nunca é região.
// Nada aqui faz um clique ter efeito (U12d).
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { App } = await import('../src/app.js');
const { regioesDosAlvos } = await import('../src/regioes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const alvo = (i, estado = 'em mira') => ({ nome: `Unidade ${String(i).padStart(2, '0')}`, simbolo: estado === 'incerto' ? '?' : '·', estado, detalhe: `turma X${i}` });

test('regioesDosAlvos com `indices`: o id usa o índice real de cada linha visível', () => {
    const regioes = regioesDosAlvos({ indices: [0, 1, 9], x: 2, y: 5, largura: 30 });
    assert.deepEqual(regioes.map(r => [r.id, r.y]), [['alvo:0', 5], ['alvo:1', 6], ['alvo:9', 7]]);
    assert.deepEqual(regioesDosAlvos({ indices: [], x: 2, y: 5, largura: 30 }), []);
});

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 30]]) {
    test(`${colunas}×${linhas}: lista inteira, uma região por linha, no sítio onde cada alvo foi desenhado`, async () => {
        const estado = ESTADOS_DEMO[0];
        const medidas = [];
        const instancia = render(h(EcraDetalhes, { estado, colunas, linhas, aoMedirRegioes: r => medidas.push(r) }));
        await esperar();
        const quadro = instancia.lastFrame().split('\n');
        const regioes = medidas.at(-1);
        assert.deepEqual(regioes.map(r => r.id), estado.alvos.map((_, i) => `alvo:${i}`));
        regioes.forEach((regiao, i) => {
            const linha = quadro[regiao.y - 1];
            assert.ok(linha.includes(estado.alvos[i].nome), `a linha ${regiao.y} é «${estado.alvos[i].nome}»`);
            assert.match(linha.slice(regiao.x - 1, regiao.x - 1 + regiao.largura), /^ [▌ ] /, 'a região começa na margem, antes da marca ▌');
        });
        cleanup();
    });
}

test('lista cortada a 80×24: as incertas sobem, o id é o índice real e «… mais N» não é região', async () => {
    const alvos = Array.from({ length: 14 }, (_, i) => alvo(i, i === 11 ? 'incerto' : 'em mira'));
    const estado = { ...ESTADOS_DEMO[0], alvos, selecionado: 0, contagem: '14' };
    const medidas = [];
    const instancia = render(h(EcraDetalhes, { estado, colunas: 80, linhas: 24, aoMedirRegioes: r => medidas.push(r) }));
    await esperar();
    const quadro = instancia.lastFrame().split('\n');
    assert.ok(quadro.some(l => l.includes('… mais')), 'a lista está mesmo cortada');
    const regioes = medidas.at(-1);
    assert.ok(regioes.length < 14 && regioes.length > 0);
    assert.ok(regioes.some(r => r.id === 'alvo:11'), 'a incerta (índice 11) está à vista com o seu índice');
    for (const regiao of regioes) {
        const i = Number(regiao.id.split(':')[1]);
        assert.ok(quadro[regiao.y - 1].includes(alvos[i].nome), `a região ${regiao.id} cobre a linha de «${alvos[i].nome}»`);
    }
    const linhaMais = quadro.findIndex(l => l.includes('… mais')) + 1;
    assert.equal(regioes.some(r => r.y === linhaMais), false, '«… mais N» não é clicável');
    cleanup();
});

test('sem alvos, 60×20 e desmontar: lista vazia', async () => {
    const vazio = [];
    render(h(EcraDetalhes, { estado: { ...ESTADOS_DEMO.find(e => e.id === 'sem-dados') }, colunas: 100, linhas: 30, aoMedirRegioes: r => vazio.push(r) }));
    await esperar();
    assert.deepEqual(vazio.at(-1), []);
    cleanup();
    const pequeno = [];
    render(h(EcraDetalhes, { estado: ESTADOS_DEMO[0], colunas: 60, linhas: 20, aoMedirRegioes: r => pequeno.push(r) }));
    await esperar();
    assert.deepEqual(pequeno.at(-1), []);
    cleanup();
    const grande = [];
    const instancia = render(h(EcraDetalhes, { estado: ESTADOS_DEMO[0], colunas: 100, linhas: 30, aoMedirRegioes: r => grande.push(r) }));
    await esperar();
    assert.equal(grande.at(-1).length, 5);
    instancia.unmount();
    assert.deepEqual(grande.at(-1), []);
    cleanup();
});

test('na App: com os Detalhes abertos o aoRato recebe as linhas dos Detalhes; fechados, as do Estado', async () => {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const recebidos = [];
    const instancia = render(h(App, { rato, aoRato: (e, regioes) => recebidos.push(regioes) }));
    await esperar();
    const evento = { tipo: 'carrega', botao: 'esquerdo', x: 5, y: 5, shift: false, alt: false, ctrl: false };
    instancia.stdin.write('d');
    await esperar(80);
    ouvinte(evento);
    const frame = instancia.lastFrame().split('\n');
    const dosDetalhes = recebidos[0];
    assert.equal(dosDetalhes.filter(r => r.id.startsWith('alvo:')).length, 5);
    const primeira = dosDetalhes.find(r => r.id === 'alvo:0');
    assert.ok(frame[primeira.y - 1].includes('Álgebra Linear'), 'a região aponta para a linha dos Detalhes, não para a do Estado');
    assert.ok(!dosDetalhes.some(r => r.id === '?'), 'o rodapé do Estado já não está');
    instancia.stdin.write('d');
    await esperar(80);
    ouvinte(evento);
    assert.ok(recebidos[1].some(r => r.id === '?'), 'fechados os Detalhes, voltam as regiões do Estado');
    cleanup();
});
