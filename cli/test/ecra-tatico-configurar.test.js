import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R221 (U7b, D233 a D235): o ecrã do `configurar` (aviso com «sim» escrito, a correr, fim) e o fluxo dele.
// Nenhum teste lança o `configurar` a sério: o lançador é sempre um falso (regra 1 e 2; nada de rede nem de processos).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraConfigurarTatico, FluxoConfigurarTatico } = await import('../src/ecra-tatico-configurar.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const TS = '2026-12-04T10:00:00.000Z';

function lancadorFalso() {
    const f = { lancamentos: 0, cancelamentos: 0, pedido: null };
    f.lancar = pedido => { f.lancamentos++; f.pedido = pedido; return { cancelar: () => { f.cancelamentos++; }, pid: 1 }; };
    return f;
}

function montarFluxo({ bloqueio = null, ...resto } = {}) {
    const falso = lancadorFalso();
    let terminou = 0;
    const a = render(h(FluxoConfigurarTatico, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, bloqueio, lancar: falso.lancar, aoTerminar: () => { terminou++; }, semMovimento: true, ...resto }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    return { a, quadro, premir, escrever, falso, terminou: () => terminou };
}

const vista = props => semCor(render(h(EcraConfigurarTatico, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, fase: 'aviso', ...props })).lastFrame());

// ---- a vista ----

test('o aviso diz o que o configurar faz e o que não faz, e pede «sim»', () => {
    const q = vista({});
    assert.match(q, /CONFIGURAR · SITE REAL/);
    assert.match(q, /entra no InforEstudante a sério/);
    assert.match(q, /só lê/i);
    assert.match(q, /config\.proposto\.json/);
    assert.match(q, /nunca o config\.json|não altera o config\.json/);
    assert.match(q, /Escreve sim e carrega em Enter para correr:/);
    assert.match(q, /Enter.*corre \(só com sim\)/);
});

test('o bloqueio (agendador ativo) mostra o motivo e só deixa voltar', () => {
    const q = vista({ bloqueio: 'O agendador está ativo.' });
    assert.match(q, /O agendador está ativo\./);
    assert.doesNotMatch(q, /Escreve sim/);
    assert.doesNotMatch(q, /corre \(só com sim\)/);
});

test('terminal pequeno demais: não desenha o ecrã', () => {
    const q = vista({ colunas: 40, linhas: 10 });
    assert.doesNotMatch(q, /Escreve sim/);
});

test('o fim com proposta mostra o número de UCs, o sítio, os avisos e que o config.json ficou como estava', () => {
    const registo = [
        `${TS} Proposta com 3 UC(s) escrita em /pasta/config.proposto.json.`,
        `${TS}   AVISO: UC Física sem turmas abertas`
    ];
    const q = vista({ fase: 'fim', registo, fim: { codigo: 0, sinal: null } });
    assert.match(q, /PROPOSTA ESCRITA/);
    assert.match(q, /3 UC\(s\)/);
    assert.match(q, /config\.proposto\.json/);
    assert.match(q, /UC Física sem turmas abertas/);
    assert.match(q, /O config\.json não foi alterado/);
    assert.match(q, /PREENCHER/);
});

test('o fim com a recusa «agendador ativo» diz que nada foi tocado', () => {
    const registo = [`${TS} Erro: O agendador está em execução (pid 123); pára-o antes de configurar.`];
    const q = vista({ fase: 'fim', registo, fim: { codigo: 1, sinal: null } });
    assert.match(q, /agendador/i);
    assert.match(q, /Nada foi tocado|nada foi escrito/i);
    assert.doesNotMatch(q, /PROPOSTA ESCRITA/);
});

test('o fim com código diferente de zero mostra as últimas linhas do registo', () => {
    const q = vista({ fase: 'fim', registo: [`${TS} A fazer login (via .env)...`, `${TS} Erro: o site não respondeu`], fim: { codigo: 1, sinal: null } });
    assert.match(q, /O CONFIGURAR FALHOU/);
    assert.match(q, /código 1/);
    assert.match(q, /o site não respondeu/);
});

test('o fim com código 0 mas sem a linha da proposta não inventa uma proposta', () => {
    const q = vista({ fase: 'fim', registo: [`${TS} A fazer login (via .env)...`], fim: { codigo: 0, sinal: null } });
    assert.doesNotMatch(q, /PROPOSTA ESCRITA/);
    assert.match(q, /sem a proposta|não confirmou/i);
});

test('o fim por sinal ou por erro de arranque', () => {
    assert.match(vista({ fase: 'fim', fim: { codigo: null, sinal: 'SIGTERM' } }), /foi parado \(SIGTERM\)/);
    assert.match(vista({ fase: 'fim', fim: { erro: 'nao-arrancou' } }), /Não consegui arrancar o configurar/);
});

// ---- o fluxo ----

test('o fluxo: sem «sim» o Enter não lança nada; com «sim» (qualquer caixa, com espaços) lança uma vez', async () => {
    const { a, quadro, premir, escrever, falso } = montarFluxo();
    try {
        assert.match(quadro(), /CONFIGURAR · SITE REAL/);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 0, 'o Enter vazio não lança');
        await escrever('nao'); await premir(ENTER);
        assert.equal(falso.lancamentos, 0, '«nao» não lança');
        for (let i = 0; i < 3; i++) await premir('\u007F');
        await escrever(' SiM '); await premir(ENTER);
        assert.equal(falso.lancamentos, 1);
        assert.match(quadro(), /CONFIGURAR · A CORRER/);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 1, 'a correr, o Enter não lança outra vez');
    } finally { a.unmount(); }
});

test('o fluxo: a correr mostra o registo sem a hora; no fim mostra a proposta; o Esc depois do fim não cancela nada', async () => {
    const { a, quadro, premir, escrever, falso, terminou } = montarFluxo();
    try {
        await escrever('sim'); await premir(ENTER);
        falso.pedido.aoLinha(`${TS} A ler a lista e cada UC, com uma pausa entre elas (só leitura)...`);
        await esperar(150);
        assert.match(quadro(), /A ler a lista e cada UC/);
        assert.doesNotMatch(quadro(), /2026-12-04T10/, 'a hora do registo não se mostra');
        falso.pedido.aoLinha(`${TS} Proposta com 2 UC(s) escrita em /pasta/config.proposto.json.`);
        falso.pedido.aoFim({ codigo: 0, sinal: null });
        await esperar();
        assert.match(quadro(), /PROPOSTA ESCRITA/);
        assert.match(quadro(), /2 UC\(s\)/);
        await premir(ESC);
        assert.equal(falso.cancelamentos, 0, 'o processo já tinha acabado');
        assert.equal(terminou(), 1);
    } finally { a.unmount(); }
});

test('o fluxo: o Esc a correr pára o processo (uma vez) e volta; o Esc no aviso volta sem lançar nada', async () => {
    const a1 = montarFluxo();
    try {
        await a1.premir(ESC);
        assert.equal(a1.terminou(), 1);
        assert.equal(a1.falso.lancamentos, 0);
        assert.equal(a1.falso.cancelamentos, 0);
    } finally { a1.a.unmount(); }
    const a2 = montarFluxo();
    try {
        await a2.escrever('sim'); await a2.premir(ENTER); await a2.premir(ESC);
        assert.equal(a2.terminou(), 1);
        assert.equal(a2.falso.cancelamentos, 1);
    } finally { a2.a.unmount(); }
    assert.equal(a2.falso.cancelamentos, 1, 'desmontar depois de cancelar não cancela outra vez');
});

test('o fluxo: desmontar a correr pára o processo', async () => {
    const { a, premir, escrever, falso } = montarFluxo();
    await escrever('sim'); await premir(ENTER);
    a.unmount();
    assert.equal(falso.cancelamentos, 1);
});

test('o fluxo: um lançador que rebenta mostra «Não consegui arrancar», sem a mensagem do erro', async () => {
    const { a, quadro, premir, escrever, terminou } = montarFluxo({ lancar: () => { throw new Error('/home/dono/segredo'); } });
    try {
        await escrever('sim'); await premir(ENTER);
        assert.match(quadro(), /Não consegui arrancar o configurar/);
        assert.doesNotMatch(quadro(), /segredo/);
        await premir(ESC);
        assert.equal(terminou(), 1);
    } finally { a.unmount(); }
});

test('o fluxo: com bloqueio nenhum «sim» lança nada', async () => {
    const { a, quadro, premir, escrever, falso } = montarFluxo({ bloqueio: 'O agendador está ativo.' });
    try {
        assert.match(quadro(), /O agendador está ativo\./);
        await escrever('sim'); await premir(ENTER);
        assert.equal(falso.lancamentos, 0);
    } finally { a.unmount(); }
});
