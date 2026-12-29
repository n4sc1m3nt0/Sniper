import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Beta, decisão 23 da R440 (U7): havia dois caminhos para as turmas. Configurações › Turmas abria a escolha da proposta do `configurar` antigo (que propõe
// `PREENCHER` para o aluno completar, e sem proposta mandava correr o `configurar`), e o iA (`i`) propõe as turmas já escolhidas. Agora, com o iA, a linha
// Turmas diz «propor com o iA» e o Enter abre o iA; o `npm run configurar` fica como comando avançado, fora da CLI (o painel diz onde). Sem o iA, e
// perto da hora H, fica tudo como antes.
process.env.FORCE_COLOR = '3';
const { render, cleanup } = await import('ink-testing-library');
const { EcraConfiguracoes, LINHAS_DAS_CONFIGURACOES } = await import('../src/ecra-configuracoes.js');
const { App } = await import('../src/app.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const lido = q => semCor(q).replace(/\s+/gu, ' ');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const COR_DO_IA = /\u001B\[[0-9;]*38;2;255;138;61m[^\u001B]*iA/u;
const COMPLETAS = { existe: true, utilizador: true, palavraPasse: true };
const TURMAS = LINHAS_DAS_CONFIGURACOES.indexOf('turmas');
const vista = (extra, colunas = 120, linhas = 34) => render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '12:00', credenciais: COMPLETAS, comTurmas: true, cursor: TURMAS, colunas, linhas, ...extra })).lastFrame();

test('U7: com o iA a linha Turmas diz «propor com o iA» (o iA na cor dele) e o painel diz que o configurar é avançado, fora da CLI', () => {
    const q = vista({ comAutopiloto: true, turmasPeloIA: true });
    assert.match(lido(q), /Turmas .*Escolha propor com o iA/u);
    assert.doesNotMatch(lido(q), /escolher as turmas/u);
    assert.match(q, COR_DO_IA);
    assert.match(lido(q), /Enter abre o iA/u);
    assert.match(lido(q), /À mão \(avançado\): npm run/u);
    assert.match(lido(q), /configurar, fora desta CLI/u);
    assert.match(lido(q), /avançado/u);
});

test('U7: sem o iA, ou perto da hora H, a linha é a de antes', () => {
    assert.match(lido(vista({ comAutopiloto: false })), /Turmas .*Escolha escolher as turmas/u);
    assert.match(lido(vista({ comAutopiloto: true, turmasPeloIA: false })), /Turmas .*Escolha escolher as turmas/u, 'vindo do iA (o controlo manual), as turmas à mão');
    assert.match(lido(vista({ comAutopiloto: true, turmasPeloIA: true, janela: true })), /Escolha fechado perto da hora H/u);
});

const PROPS = { semMovimento: true, escreverCredenciais: () => {}, relerCredenciais: () => COMPLETAS, lerTurmas: () => ({ erro: 'Ainda não há proposta de turmas: corre npm run configurar (só lê o site, não grava nada).', grupos: [], jaPreenchidas: 0 }), lancarConfigurar: () => ({ cancelar() {} }) };
async function enterNasTurmas(a) {
    await esperar();
    a.stdin.write('c'); await esperar();
    for (let i = 0; i < TURMAS; i += 1) { a.stdin.write('\u001B[B'); await esperar(); }
    a.stdin.write('\r'); await esperar();
}

test('U7 na App: com o iA, o Enter em Turmas abre o iA (não a escolha da proposta nem o configurar)', async () => {
    let lancado = 0;
    const a = render(h(App, { ...PROPS, lancarAutopiloto: () => { lancado += 1; return { cancelar() {} }; } }));
    try {
        await enterNasTurmas(a);
        const q = lido(a.lastFrame());
        assert.doesNotMatch(q, /Configurações/u, 'saiu das Configurações');
        assert.doesNotMatch(q, /Ainda não há proposta/u);
        assert.doesNotMatch(q, /ESCOLHER TURMAS|TURMAS ─/u);
        assert.match(q, /Escreve sim/u, 'o aviso do iA, que pede o «sim» antes de entrar no site');
        assert.equal(lancado, 0, 'abrir o iA não o lança: só o «sim» o faz');
    } finally { a.unmount(); cleanup(); }
});

test('U7 na App: sem o iA, o Enter em Turmas abre as turmas como antes', async () => {
    const a = render(h(App, PROPS));
    try {
        await enterNasTurmas(a);
        assert.match(lido(a.lastFrame()), /Ainda não há proposta/u);
    } finally { a.unmount(); cleanup(); }
});

test('U7 na App: com o iA e sem leitor da proposta, a linha Turmas também abre o iA', async () => {
    const { lerTurmas, lancarConfigurar, ...sem } = PROPS;
    const a = render(h(App, { ...sem, lancarAutopiloto: () => ({ cancelar() {} }) }));
    try {
        await enterNasTurmas(a);
        assert.match(lido(a.lastFrame()), /Escreve sim/u);
    } finally { a.unmount(); cleanup(); }
});

test('U7: o «iA» da linha Turmas e do painel é a peça laranja, não texto simples', () => {
    const q = vista({ comAutopiloto: true, turmasPeloIA: true });
    const linhaTurmas = q.split('\n').find(l => semCor(l).includes('propor com o'));
    assert.match(linhaTurmas, COR_DO_IA);
    const painel = q.split('\n').find(l => semCor(l).includes('Enter abre o'));
    assert.match(painel.slice(painel.indexOf('Enter abre o')), COR_DO_IA);
});
