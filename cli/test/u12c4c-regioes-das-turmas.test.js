import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';

// R318 (U12c-4c, D268): as regiões das linhas de turmas do grupo aberto, medidas depois de desenhar. O id leva o índice REAL da turma na oferta
// do grupo (`turma:N`), também quando a lista está cortada em janela; as linhas «… +N acima/abaixo» nunca são região. Só há regiões enquanto se
// escolhe (não na revisão final, nem sem proposta). Nada aqui faz um clique marcar ou confirmar (U12d).
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { EcraTurmas } = await import('../src/ecra-escolher-turmas.js');
const { App } = await import('../src/app.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const grupo = (n, uc = 'Análise Matemática') => ({ indice: 0, uc, tipo: 'TP', oferta: Array.from({ length: n }, (_, i) => `TP${i + 1}`) });
const proposta = n => ({ erro: null, grupos: [grupo(n), { indice: 1, uc: 'Física', tipo: null, oferta: ['T1', 'T2'] }], jaPreenchidas: 0 });
const base = { modo: 'simulacao', hora: '14:32' };

async function desenhar(props) {
    const medidas = [];
    const instancia = render(h(EcraTurmas, { ...base, ...props, aoMedirRegioes: r => medidas.push(r) }));
    await esperar();
    return { instancia, medidas, quadro: instancia.lastFrame().split('\n') };
}

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 30]]) {
    test(`${colunas}×${linhas}: uma região por turma, no sítio onde cada uma foi desenhada`, async () => {
        const { medidas, quadro } = await desenhar({ colunas, linhas, proposta: proposta(4), cursor: 1 });
        const regioes = medidas.at(-1);
        assert.deepEqual(regioes.map(r => r.id), ['turma:0', 'turma:1', 'turma:2', 'turma:3']);
        regioes.forEach((regiao, i) => {
            const linha = quadro[regiao.y - 1];
            assert.ok(linha.includes(`TP${i + 1}`), `a linha ${regiao.y} é a turma TP${i + 1}`);
            assert.match(linha.slice(regiao.x - 1, regiao.x - 1 + regiao.largura), colunas >= 100 ? /^[❯ ] [○◉]/ : /^ [❯ ] [○◉]/, 'a região começa na primeira coluna da linha (a 80 colunas há margem de uma, a 100 ou mais a coluna da lista já a traz), antes do cursor');
            assert.equal(regiao.altura, 1);
        });
        cleanup();
    });
}

test('lista cortada em janela: o id é o índice real e «… +N» nunca é região', async () => {
    const { medidas, quadro } = await desenhar({ colunas: 80, linhas: 24, proposta: proposta(40), cursor: 20 });
    const regioes = medidas.at(-1);
    assert.ok(regioes.length > 0 && regioes.length < 40);
    assert.ok(quadro.some(l => l.includes('… +') && l.includes('acima')) && quadro.some(l => l.includes('… +') && l.includes('abaixo')), 'há janela dos dois lados');
    assert.ok(regioes.some(r => r.id === 'turma:20'), 'a turma do cursor está lá, com o índice real');
    for (const regiao of regioes) assert.ok(quadro[regiao.y - 1].includes(`TP${Number(regiao.id.split(':')[1]) + 1} `) || quadro[regiao.y - 1].trimEnd().endsWith(`TP${Number(regiao.id.split(':')[1]) + 1}`), `${regiao.id} cobre a sua linha`);
    for (const [i, l] of quadro.entries()) if (l.includes('… +')) assert.equal(regioes.some(r => r.y === i + 1), false, 'as linhas «… +N» não são clicáveis');
    cleanup();
});

test('sem proposta, na revisão final, a 60×20 e ao desmontar: lista vazia', async () => {
    assert.deepEqual((await desenhar({ colunas: 100, linhas: 30, proposta: { erro: 'Não foi possível ler a proposta.', grupos: [], jaPreenchidas: 0 } })).medidas.at(-1), []);
    cleanup();
    assert.deepEqual((await desenhar({ colunas: 100, linhas: 30, proposta: proposta(3), indice: 2, escolhas: [['TP1'], null] })).medidas.at(-1), [], 'a revisão final não tem turmas para clicar');
    cleanup();
    assert.deepEqual((await desenhar({ colunas: 60, linhas: 20, proposta: proposta(3) })).medidas.at(-1), []);
    cleanup();
    const { instancia, medidas } = await desenhar({ colunas: 100, linhas: 30, proposta: proposta(3) });
    assert.equal(medidas.at(-1).length, 3);
    instancia.unmount();
    assert.deepEqual(medidas.at(-1), []);
    cleanup();
});

test('na App: com as Turmas abertas o aoRato recebe as turmas; fechadas, voltam as do Estado', async () => {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const recebidos = [];
    const lerTurmas = () => proposta(3);
    const instancia = render(h(App, { ...PROPS_DAS_CONFIGURACOES, rato, aoRato: (e, regioes) => recebidos.push(regioes.map(r => r.id)), lerTurmas }));
    await esperar();
    const evento = { tipo: 'carrega', botao: 'esquerdo', x: 5, y: 5, shift: false, alt: false, ctrl: false };
    await abrirTurmas(async t => { instancia.stdin.write(t); await esperar(80); });
    ouvinte(evento);
    instancia.stdin.write('\u001B');
    await esperar(80);
    instancia.stdin.write('\u001B'); // R325: o Esc volta às Configurações e o seguinte ao Estado
    await esperar(80);
    ouvinte(evento);
    assert.deepEqual(recebidos[0], ['turma:0', 'turma:1', 'turma:2']);
    assert.ok(recebidos[1].includes('alvo:0') && !recebidos[1].some(id => id.startsWith('turma:')));
    cleanup();
});
