import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// I4b-2a: o ecrã do assistente («ASSISTENTE · SITE REAL»): aviso com «sim» escrito, a ler a lista, escolher as UCs, fim. O lançador é sempre um falso (regra 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAssistenteTatico, FluxoAssistenteTatico } = await import('../src/ecra-tatico-assistente.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const BAIXO = '\u001B[B';
const CIMA = '\u001B[A';
const UCS = ['UC 01000068 Análise Matemática I', 'UC 01000079 Estatística', 'UC 01000080 Física', 'UCs: 3'];

function montarFluxo({ bloqueio = null, linhas = 30, ...resto } = {}) {
    const f = { lancamentos: 0, cancelamentos: 0, pedido: null };
    const lancar = pedido => { f.lancamentos++; f.pedido = pedido; return { cancelar: () => { f.cancelamentos++; }, pid: 1 }; };
    let terminou = 0;
    const escolhas = [];
    const a = render(h(FluxoAssistenteTatico, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas, bloqueio, lancar, aoTerminar: () => { terminou++; }, aoEscolher: c => escolhas.push(c), semMovimento: true, ...resto }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    const ate = async (ucs = UCS, fim = { codigo: 0, sinal: null }) => { await escrever('sim'); await premir(ENTER); for (const l of ucs) f.pedido.aoLinha(l); f.pedido.aoFim(fim); await esperar(); };
    return { a, quadro, premir, escrever, f, ate, escolhas, terminou: () => terminou };
}
const vista = props => semCor(render(h(EcraAssistenteTatico, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, fase: 'aviso', ...props })).lastFrame());

test('o aviso diz que entra no site real, que só lê a lista de UCs e que não escreve nada, e pede «sim»', () => {
    const q = vista({});
    assert.match(q, /ASSISTENTE · SITE REAL/);
    assert.match(q, /entra no InforEstudante a sério/);
    assert.match(q, /só lê a lista de UCs/i);
    assert.match(q, /não escreve nada|Não escreve nada/);
    assert.match(q, /Escreve sim e carrega em Enter para correr:/);
});

test('o bloqueio mostra o motivo e só deixa voltar', () => {
    const q = vista({ bloqueio: 'O agendador está ativo.' });
    assert.match(q, /O agendador está ativo\./);
    assert.doesNotMatch(q, /Escreve sim/);
});

test('sem «sim» o Enter não lança nada; com «sim» lança uma só vez', async () => {
    const t = montarFluxo();
    await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 0);
    await t.escrever('nao');
    await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 0);
    const u = montarFluxo();
    await u.escrever('SIM');
    await u.premir(ENTER);
    await u.premir(ENTER);
    assert.equal(u.f.lancamentos, 1);
    assert.match(u.quadro(), /A LER/);
});

test('depois da lista mostra as UCs com caixas, todas por marcar, e o cursor na primeira', async () => {
    const t = montarFluxo();
    await t.ate();
    const q = t.quadro();
    assert.match(q, /ESCOLHER UCs/);
    for (const nome of ['Análise Matemática I', 'Estatística', 'Física']) assert.match(q, new RegExp(nome));
    assert.equal((q.match(/\[ \]/g) ?? []).length, 3);
    assert.match(q, /0 de 3 marcadas/);
});

test('setas movem, espaço marca e desmarca, «a» marca todas e depois nenhuma', async () => {
    const t = montarFluxo();
    await t.ate();
    await t.premir(' ');
    assert.match(t.quadro(), /1 de 3 marcadas/);
    await t.premir(BAIXO); await t.premir(BAIXO); await t.premir(' ');
    assert.match(t.quadro(), /2 de 3 marcadas/);
    await t.premir(CIMA); await t.premir(CIMA); await t.premir(' ');
    assert.match(t.quadro(), /1 de 3 marcadas/);
    await t.premir('a');
    assert.match(t.quadro(), /3 de 3 marcadas/);
    await t.premir('a');
    assert.match(t.quadro(), /0 de 3 marcadas/);
});

test('o cursor não sai da lista (nem por cima nem por baixo)', async () => {
    const t = montarFluxo();
    await t.ate();
    for (let i = 0; i < 6; i++) await t.premir(BAIXO);
    await t.premir(' ');
    for (let i = 0; i < 6; i++) await t.premir(CIMA);
    await t.premir(' ');
    assert.match(t.quadro(), /2 de 3 marcadas/);
});

test('Enter sem nenhuma marcada não avança e diz porquê; com marcadas entrega os códigos, por ordem da lista', async () => {
    const t = montarFluxo();
    await t.ate();
    await t.premir(ENTER);
    assert.deepEqual(t.escolhas, []);
    assert.match(t.quadro(), /Marca pelo menos uma UC/);
    await t.premir(BAIXO); await t.premir(BAIXO); await t.premir(' ');
    await t.premir(CIMA); await t.premir(CIMA); await t.premir(' ');
    await t.premir(ENTER);
    assert.deepEqual(t.escolhas, [['01000068', '01000080']]);
    const q = t.quadro();
    assert.match(q, /Escolheste 2 UC/);
    assert.match(q, /npm run assistente -- --ucs 01000068,01000080/);
    assert.match(q, /config\.json não foi alterado/);
});

test('uma lista grande rola com o cursor e mostra quantas ficam abaixo', async () => {
    const muitas = Array.from({ length: 40 }, (_, i) => `UC ${String(1000000 + i).padStart(8, '0')} UC número ${i}`);
    const t = montarFluxo({ linhas: 24 });
    await t.ate(muitas);
    assert.match(t.quadro(), /abaixo/);
    for (let i = 0; i < 39; i++) await t.premir(BAIXO);
    const q = t.quadro();
    assert.match(q, /UC número 39/);
    assert.match(q, /acima/);
});

test('agendador ativo, erro e sem UCs: mensagens claras e nada de lista', async () => {
    const a = montarFluxo();
    await a.ate(['Erro: O agendador está em execução (pid 5). Pára-o primeiro.'], { codigo: 1, sinal: null });
    assert.match(a.quadro(), /ASSISTENTE RECUSADO/);
    const b = montarFluxo();
    await b.ate(['Erro: Não consegui ler a lista de UCs (sem-tabela).'], { codigo: 1, sinal: null });
    assert.match(b.quadro(), /O ASSISTENTE FALHOU/);
    assert.match(b.quadro(), /sem-tabela/);
    const c = montarFluxo();
    await c.ate(['UCs: 0'], { codigo: 0, sinal: null });
    assert.match(c.quadro(), /sem a lista de UCs|Não encontrei UCs/);
    assert.doesNotMatch(c.quadro(), /ESCOLHER UCs/);
});

test('Esc volta em todas as fases e, a correr, pára o processo (uma só vez)', async () => {
    const a = montarFluxo();
    await a.premir(ESC);
    assert.equal(a.terminou(), 1);
    const b = montarFluxo();
    await b.escrever('sim'); await b.premir(ENTER);
    await b.premir(ESC);
    assert.equal(b.f.cancelamentos, 1);
    assert.equal(b.terminou(), 1);
    b.a.unmount();
    assert.equal(b.f.cancelamentos, 1);
    const c = montarFluxo();
    await c.ate();
    await c.premir(ESC);
    assert.equal(c.terminou(), 1);
    assert.equal(c.f.cancelamentos, 0);
});

test('um erro ao lançar mostra só «Não consegui arrancar», sem a mensagem do erro', async () => {
    const a = render(h(FluxoAssistenteTatico, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar: () => { throw new Error('/casa/segredo/x'); }, aoTerminar() {}, aoEscolher() {}, semMovimento: true }));
    for (const c of 'sim') { a.stdin.write(c); await esperar(); }
    a.stdin.write(ENTER); await esperar();
    const q = semCor(a.lastFrame());
    assert.match(q, /Não consegui arrancar/);
    assert.doesNotMatch(q, /segredo/);
});

test('terminal pequeno demais: não desenha o ecrã', () => {
    assert.doesNotMatch(vista({ colunas: 40, linhas: 10 }), /Escreve sim/);
});
