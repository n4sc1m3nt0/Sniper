import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R316 (U12c-4a, D268): as regiões das linhas das Configurações (quatro; cinco desde a R324 e seis desde a R549), medidas depois de desenhar, como as dos alvos no Estado (U12c-3).
// Ids `linha:0` a `linha:5`. Nada aqui faz um clique ter efeito (U12d); o modo e a hora H são só de leitura e nunca abrem nada.
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { EcraConfiguracoes, LINHAS_DAS_CONFIGURACOES } = await import('../src/ecra-configuracoes.js');
const { App } = await import('../src/app.js');
const { regioesDosAlvos } = await import('../src/regioes.js');

const esperar = (ms = 40) => new Promise(resolver => setTimeout(resolver, ms));
const NOMES = ['Credenciais', 'Modo', 'Hora H', 'Turmas', 'Automação', 'Vagas', 'Verificação', 'Limpeza']; // R324 (U15a): a Turmas entrou; R549 (D478): a Vagas
const props = { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, comAutomacao: true };

test('regioesDosAlvos aceita outro prefixo para o id (por omissão `alvo`)', () => {
    assert.deepEqual(regioesDosAlvos({ quantidade: 2, x: 1, y: 3, largura: 9, prefixo: 'linha' }).map(r => r.id), ['linha:0', 'linha:1']);
    assert.deepEqual(regioesDosAlvos({ quantidade: 1, x: 1, y: 3, largura: 9 }).map(r => r.id), ['alvo:0']);
});

const PAINEIS = ['Conta', 'Modo', 'Hora H', 'Turmas', 'Arranque automático', 'Vagas', 'Verificação diária', 'Limpar configurações'];
for (const [colunas, linhas] of [[100, 30], [120, 30], [160, 50]]) {
    test(`${colunas}×${linhas}: cada região é o painel da opção, inteiro, da borda de cima à de baixo`, async () => {
        const medidas = [];
        const instancia = render(h(EcraConfiguracoes, { ...props, cursor: 1, colunas, linhas, aoMedirRegioes: r => medidas.push(r) }));
        await esperar();
        const quadro = instancia.lastFrame().replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, '').split('\n').map(l => [...l]);
        const regioes = medidas.at(-1);
        assert.deepEqual(regioes.map(r => r.id), LINHAS_DAS_CONFIGURACOES.map((_, i) => `linha:${i}`));
        regioes.forEach((r, i) => {
            const cima = quadro[r.y - 1].slice(r.x - 1, r.x - 1 + r.largura).join(''), baixo = quadro[r.y + r.altura - 2].slice(r.x - 1, r.x - 1 + r.largura).join('');
            assert.ok(cima.startsWith(`╭─ ${i + 1} ${PAINEIS[i]} ─`) && cima.endsWith('╮'), cima);
            assert.ok(baixo.startsWith('╰') && baixo.endsWith('╯'), baixo);
        });
        cleanup();
    });
}

for (const [colunas, linhas] of [[80, 24], [99, 30]]) {
    test(`${colunas}×${linhas}: cada região é a linha onde o nome foi desenhado, começando na primeira coluna`, async () => {
        const medidas = [];
        const instancia = render(h(EcraConfiguracoes, { ...props, cursor: 1, colunas, linhas, aoMedirRegioes: r => medidas.push(r) }));
        await esperar();
        const quadro = instancia.lastFrame().split('\n');
        const regioes = medidas.at(-1);
        assert.deepEqual(regioes.map(r => r.id), LINHAS_DAS_CONFIGURACOES.map((_, i) => `linha:${i}`));
        regioes.forEach((regiao, i) => {
            const linha = quadro[regiao.y - 1];
            assert.ok(linha.includes(NOMES[i]), `a linha ${regiao.y} é «${NOMES[i]}»`);
            assert.match(linha.slice(regiao.x - 1, regiao.x - 1 + regiao.largura), new RegExp(`^ [❯ ] ${NOMES[i]}`), 'a região começa na margem da linha, antes do cursor ❯');
            assert.equal(regiao.altura, 1);
        });
        assert.deepEqual(regioes.map(r => r.y), [0, 1, 2, 3, 4, 5, 6, 7].map(i => regioes[0].y + i), 'linhas seguidas');
        cleanup();
    });
}

test('60×20: pequeno demais, lista vazia; ao desmontar também', async () => {
    const medidas = [];
    const pequeno = render(h(EcraConfiguracoes, { ...props, colunas: 60, linhas: 20, aoMedirRegioes: r => medidas.push(r) }));
    await esperar();
    assert.deepEqual(medidas.at(-1), []);
    cleanup();
    const grande = [];
    const instancia = render(h(EcraConfiguracoes, { ...props, colunas: 100, linhas: 30, aoMedirRegioes: r => grande.push(r) }));
    await esperar();
    assert.ok(grande.at(-1).length === 8);
    instancia.unmount();
    assert.deepEqual(grande.at(-1), [], 'desmontado, nada é clicável');
    cleanup();
});

test('na App: com as Configurações abertas o aoRato recebe as oito linhas (e já não as do Estado); ao fechar, as do Estado voltam', async () => {
    let ouvinte = null;
    const rato = { ligar() {}, desligar() {}, ouvir(fn) { ouvinte = fn; return () => { ouvinte = null; }; } };
    const recebidos = [];
    const instancia = render(h(App, { rato, aoRato: (e, regioes) => recebidos.push(regioes.map(r => r.id)), escreverCredenciais: () => ({}), relerCredenciais: () => ({ utilizador: true, palavraPasse: true }) }));
    await esperar();
    const evento = { tipo: 'carrega', botao: 'esquerdo', x: 5, y: 5, shift: false, alt: false, ctrl: false };
    instancia.stdin.write('c');
    await esperar();
    ouvinte(evento);
    instancia.stdin.write('\u001B');
    await esperar(80);
    ouvinte(evento);
    await esperar();
    assert.deepEqual(recebidos[0], ['linha:0', 'linha:1', 'linha:2', 'linha:3', 'linha:4', 'linha:5', 'linha:6', 'linha:7']);
    assert.ok(recebidos[1].includes('alvo:0') && !recebidos[1].includes('linha:0'), 'fechadas as Configurações, voltam as regiões do Estado');
    cleanup();
});
