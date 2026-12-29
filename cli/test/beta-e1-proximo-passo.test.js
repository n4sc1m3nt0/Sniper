import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';

// Beta E1 (decisão 24 da R440, U4 e U10). U4: com a conta e sem turmas, o painel do iA e o `--texto` diziam «Sem avisos por agora» e «nenhuma por agora»;
// agora dizem o passo seguinte, o iA. Para saber se há turmas, a CLI lê do `config.json` só se há alguma UC (um booleano, como as credenciais da D106
// e o dia e a hora da D173). U10: o rodapé dizia «q sair (o bot continua)» mesmo sem bot a correr.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { temUCsDoTexto, lerTemUCs } = await import('../src/automacao.js');
const { proximaAjuda } = await import('../src/proxima-ajuda.js');
const { proximaAcao } = await import('../src/resumo-ao-sair.js');
const { executar } = await import('../src/entrada.js');
const { teclasDoRodape, EcraEstado } = await import('../src/app.js');
const { estadoReal } = await import('../src/dados-reais.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const PASSO = 'Próximo passo: carrega em i para ler as tuas UCs e propor as turmas.'; // o painel já se chama «iA», na cor do iA

test('E1: do config só sai «há UCs ou não» (nunca um valor), e um config ilegível é «não sei»', () => {
    assert.equal(temUCsDoTexto(JSON.stringify({ unidadesCurriculares: [{ nome: 'Segredo', opcoes: ['TP1'] }], ntfyTopic: 'segredo' })), true);
    assert.equal(temUCsDoTexto(JSON.stringify({ unidadesCurriculares: [] })), false);
    assert.equal(temUCsDoTexto('{}'), false);
    assert.equal(temUCsDoTexto('[]'), false);
    assert.equal(temUCsDoTexto('não é json'), null);
    const pasta = mkdtempSync(join(tmpdir(), 'beta-e1-'));
    try {
        assert.equal(lerTemUCs(join(pasta, 'config.json')), false, 'sem config não há turmas');
        writeFileSync(join(pasta, 'config.json'), JSON.stringify({ unidadesCurriculares: [{ nome: 'A', opcoes: ['TP1'] }] }));
        assert.equal(lerTemUCs(join(pasta, 'config.json')), true);
        assert.equal(lerTemUCs(pasta), null, 'uma pasta não se lê: «não sei»');
    } finally {
        rmSync(pasta, { recursive: true, force: true });
    }
});

test('E1 (U4): sem turmas, a próxima ajuda do iA é o passo seguinte; a conta vem antes, e sem iA não promete a tecla i', () => {
    assert.equal(proximaAjuda({ semTurmas: true, comAutopiloto: true }), PASSO);
    assert.match(proximaAjuda({ porConfigurar: [{ nome: 'Conta', detalhe: 'x' }], semTurmas: true, comAutopiloto: true }), /Falta a conta/);
    assert.doesNotMatch(proximaAjuda({ semTurmas: true, comAutopiloto: false }), /carrega em i/);
    assert.match(proximaAjuda({ semTurmas: false, comAutopiloto: true }), /Sem avisos por agora/);
});

test('E1 (U4): o `--texto` sem turmas diz para abrir o sniper e carregar em i; com turmas, como antes', () => {
    const dados = { erro: null, resumo: { total: 0, itens: [], incertas: [] } };
    assert.match(proximaAcao({ dados, modo: 'simulacao', caminhoRegisto: 'x', semTurmas: true }), /abrir o sniper \((sniper|npm run cli)\) e carregar em i/);
    assert.match(proximaAcao({ dados, modo: 'simulacao', caminhoRegisto: 'x', semTurmas: false }), /nenhuma por agora/);
    assert.match(proximaAcao({ dados, modo: 'simulacao', caminhoRegisto: 'x' }), /nenhuma por agora/);
});

const tty = (escrever = () => true) => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: escrever, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function correr({ argv = [], temTurmas }) {
    const saida = [];
    let props = null;
    const codigo = await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(t => { saida.push(String(t)); return true; }), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTemTurmas: () => temTurmas,
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElementoDaApp: p => { props = p; return null; },
        agora: () => new Date(2026, 11, 10, 9, 41, 7)
    });
    return { codigo, saida: saida.join(''), props };
}

test('E1 (U4): a entrada lê «há turmas» e passa-o ao `--texto` e à App', async () => {
    assert.match((await correr({ argv: ['--texto'], temTurmas: false })).saida, /carregar em i/);
    assert.doesNotMatch((await correr({ argv: ['--texto'], temTurmas: true })).saida, /carregar em i/);
    assert.equal((await correr({ temTurmas: false })).props.temTurmas, false);
    assert.equal((await correr({ temTurmas: null })).props.temTurmas, null);
});

test('E1 (U10), R569 (D503): o rodapé diz só «sair»; «o bot continua» diz-se ao pedir para sair, e só com o bot a correr', async () => {
    const vivas = new Set(['?', 'd', '/', 'e', 'i', 'c', 'Ctrl+C']);
    assert.equal(teclasDoRodape({ janela: false, vivas }).teclas.find(([t]) => t === 'Ctrl+C')?.[1], 'sair');
    const { App } = await import('../src/app.js');
    for (const botACorrer of [true, false]) {
        const a = render(h(App, { ler: () => ({ ...ESTADOS_DEMO[0], botACorrer }) }));
        try {
            await new Promise(r => setTimeout(r, 60));
            a.stdin.write('\u0003'); await new Promise(r => setTimeout(r, 60));
            assert.match(semCor(a.lastFrame()), /Ctrl\+C outra vez para sair/);
            assert.equal(/o bot continua/.test(semCor(a.lastFrame())), botACorrer);
        } finally { a.unmount(); }
    }
});

test('E1 (U10): o estado real sabe se o bot está a correr: à espera, sim; terminado, parado ou sem ficheiro, não', () => {
    const agora = new Date(2027, 1, 3, 9, 0, 0);
    const agendador = fase => ({ versao: 1, fase, modo: 'simulacao', pid: 123, horaH: new Date(2027, 1, 3, 10, 0, 0).toISOString(), atualizadoEm: agora.toISOString(), pontos: [], prontidao: [] });
    assert.equal(estadoReal({ agendador: agendador('espera'), agora, pidVivo: () => true }).botACorrer, true);
    assert.equal(estadoReal({ agendador: agendador('espera'), agora, pidVivo: () => false }).botACorrer, false);
    assert.equal(estadoReal({ agendador: agendador('terminado'), agora, pidVivo: () => true }).botACorrer, false);
    assert.equal(estadoReal({ agendador: null, agora }).botACorrer, false);
});

test('E1 (U10), R569: no ecrã o rodapé diz «Ctrl+C sair», com e sem bot', () => {
    const vivas = new Set(['?', 'd', '/', 'Ctrl+C']);
    const quadro = estado => semCor(render(h(EcraEstado, { estado, vivas, colunas: 120, linhas: 34 })).lastFrame());
    const semDados = ESTADOS_DEMO.find(e => e.id === 'sem-dados');
    assert.match(quadro({ ...semDados, botACorrer: false }), /Ctrl\+C sair(?! \(o bot)/);
    assert.doesNotMatch(quadro({ ...semDados, botACorrer: false }), /o bot continua/);
    assert.match(quadro({ ...ESTADOS_DEMO[0], botACorrer: true }), /Ctrl\+C sair(?! \(o bot)/);
});

test('E1 (U4): na App, sem turmas e com o iA, o painel diz o passo seguinte; com turmas ou sem saber, não', async () => {
    const { App } = await import('../src/app.js');
    const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
    for (const [temTurmas, espera] of [[false, true], [true, false], [null, false]]) {
        const a = render(h(App, { semMovimento: true, ler: () => null, temTurmas, lancarAutopiloto: () => ({ cancelar() {} }) }));
        try {
            await esperar();
            const q = semCor(a.lastFrame()).replace(/\s+/gu, ' ');
            assert.equal(q.includes('Próximo passo: carrega em i'), espera, `temTurmas ${temTurmas}`);
        } finally { a.unmount(); }
    }
});

test('E2: a entrada passa à App também o leitor, para o «há turmas?» se reler durante a sessão', async () => {
    const { props } = await correr({ temTurmas: false });
    assert.equal(typeof props.lerTemTurmas, 'function');
    assert.equal(props.lerTemTurmas(), false);
});
