import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// I4b-2a: o ecrã do autopiloto («iA · site real»): aviso com «sim» escrito, a ler a lista, escolher as UCs, fim. O lançador é sempre um falso (regra 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAutopiloto, FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');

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
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas, bloqueio, lancar, aoTerminar: () => { terminou++; }, aoEscolher: c => escolhas.push(c), semMovimento: true, ...resto }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    const ate = async (ucs = UCS, fim = { codigo: 0, sinal: null }) => { await escrever('sim'); await premir(ENTER); for (const l of ucs) f.pedido.aoLinha(l); f.pedido.aoFim(fim); await esperar(); };
    return { a, quadro, premir, escrever, f, ate, escolhas, terminou: () => terminou };
}
const vista = props => semCor(render(h(EcraAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, fase: 'aviso', ...props })).lastFrame());

test('o aviso diz que entra no site real, que só lê a lista de UCs, que só escreve o auth.json agora, e pede «sim»', () => {
    const q = vista({ detalhes: true }); // C5.5g-2b: o auth.json está em «mais detalhes»; as três linhas de entrada têm o seu teste
    assert.match(q, /iA · site real/);
    assert.match(q, /entra no InforEstudante com a tua conta/);
    assert.match(q, /só lê a lista de UCs/i);
    assert.match(q, /só escreve o auth\.json/); // D325: já não promete «não escreve nada»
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
    assert.match(u.quadro(), /a ler a lista/);
});

test('depois da lista mostra as UCs com caixas, todas marcadas (Beta D3, U9), e o cursor na primeira', async () => {
    const t = montarFluxo();
    await t.ate();
    const q = t.quadro();
    assert.match(q, /Escolher UCs/);
    for (const nome of ['Análise Matemática I', 'Estatística', 'Física']) assert.match(q, new RegExp(nome));
    assert.equal((q.match(/\[x\]/g) ?? []).length, 3);
    assert.match(q, /3 de 3 marcadas/);
    assert.match(q, /❯ \[x\] 01000068/);
});

test('setas movem, espaço marca e desmarca, «a» marca todas e depois nenhuma', async () => {
    const t = montarFluxo();
    await t.ate();
    await t.premir('a'); // Beta D3: vêm todas marcadas; parte-se de nenhuma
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
    await t.premir('a'); // Beta D3: vêm todas marcadas; parte-se de nenhuma
    for (let i = 0; i < 6; i++) await t.premir(BAIXO);
    await t.premir(' ');
    for (let i = 0; i < 6; i++) await t.premir(CIMA);
    await t.premir(' ');
    assert.match(t.quadro(), /2 de 3 marcadas/);
});

test('Enter sem nenhuma marcada não avança e diz porquê; com marcadas entrega os códigos, por ordem da lista, e lança a proposta com eles', async () => {
    const t = montarFluxo();
    await t.ate();
    await t.premir('a'); // Beta D3: vêm todas marcadas; parte-se de nenhuma
    await t.premir(ENTER);
    assert.deepEqual(t.escolhas, []);
    assert.equal(t.f.lancamentos, 1);
    assert.match(t.quadro(), /Marca pelo menos uma UC/);
    await t.premir(BAIXO); await t.premir(BAIXO); await t.premir(' ');
    await t.premir(CIMA); await t.premir(CIMA); await t.premir(' ');
    await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 1); // Beta D2: primeiro o passo das preferências
    assert.match(t.quadro(), /As tuas preferências/);
    await t.premir(ENTER);
    assert.deepEqual(t.escolhas, [['01000068', '01000080']]);
    assert.equal(t.f.lancamentos, 2);
    assert.deepEqual(t.f.pedido.argumentos, ['--ucs', '01000068,01000080', '--preferencias', 'livres=;periodo=qualquer;almoco=sim;buracos=sim;edificio=nao;horas=qualquer']);
    assert.match(t.quadro(), /a propor/);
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

const PROPOSTA = [
    'A fazer login (via .env)...', 'PROPOSTA',
    'Física T: T1  (seg 10h; vagas 5)  menos aulas seguidas',
    'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.',
    'DIFF + Beta: TP: TP1', 'DIFF - Velha: TP9', 'DIFF ~ Alfa: TP1 -> TP2, TP1'
];
async function ateProposta(t, linhas = PROPOSTA, fim = { codigo: 0, sinal: null }) {
    await t.ate();
    await t.premir('a'); await t.premir(' '); await t.premir(ENTER); await t.premir(ENTER); // Beta D3: vêm todas marcadas; fica só a primeira
    for (const l of linhas) t.f.pedido.aoLinha(l);
    t.f.pedido.aoFim(fim);
    await esperar();
    await t.premir(ENTER); // Beta D4: a proposta não traz a hora H; Enter vazio deixa-a como está (sem campo da hora, não faz nada)
}

test('a proposta mostra as turmas e o diff (+ novas, - retiradas, ~ alteradas) e pede «sim» para guardar a configuração', async () => {
    const t = montarFluxo();
    await ateProposta(t);
    const q = t.quadro();
    assert.match(q, /Proposta ─/);
    assert.match(q, /Física T: T1/);
    assert.match(q, /\+ Beta: TP: TP1/);
    assert.match(q, /- Velha: TP9/);
    assert.match(q, /~ Alfa: TP1 -> TP2, TP1/);
    assert.doesNotMatch(q, /A fazer login/);
    assert.match(q, /Escreve sim e carrega em Enter para guardar a configuração/);
    assert.match(q, /configs\/anteriores/);
});

test('sem «sim» o Enter não escreve nada; com «sim» lança o --aplicar uma só vez e mostra o resultado com a cópia', async () => {
    const t = montarFluxo();
    await ateProposta(t);
    await t.premir(ENTER);
    await t.escrever('nao'); await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 2, 'ainda só a lista e a proposta');
    for (let i = 0; i < 3; i++) await t.premir('\x7F');
    await t.escrever('sim'); await t.premir(ENTER); await t.premir(ENTER);
    assert.equal(t.f.lancamentos, 3);
    assert.deepEqual(t.f.pedido.argumentos, ['--aplicar']);
    assert.match(t.quadro(), /a guardar/);
    t.f.pedido.aoLinha('Config escrito. Cópia anterior: configs/anteriores/config-2026-12-05T10-44-00.json.');
    t.f.pedido.aoFim({ codigo: 0, sinal: null });
    await esperar();
    const q = t.quadro();
    assert.match(q, /Configuração guardada/);
    assert.match(q, /configs\/anteriores\/config-2026-12-05T10-44-00\.json/);
});

test('o --aplicar que não escreveu diz o motivo e que a configuração ficou como estava', async () => {
    const t = montarFluxo();
    await ateProposta(t);
    await t.escrever('sim'); await t.premir(ENTER);
    t.f.pedido.aoLinha('Nada escrito: config-invalida');
    t.f.pedido.aoFim({ codigo: 1, sinal: null });
    await esperar();
    const q = t.quadro();
    assert.match(q, /Configuração por escrever/);
    assert.match(q, /a configuração ficaria inválida/); // R564: por palavras
    assert.match(q, /A configuração ficou como estava/);
});

test('diff igual ou indisponível: não pede «sim» e diz porquê; proposta recusada: mostra as linhas e não pede «sim»', async () => {
    const igual = montarFluxo();
    await ateProposta(igual, [...PROPOSTA.slice(0, 4), 'DIFF igual']);
    assert.match(igual.quadro(), /já tem isto|nada a escrever/);
    assert.doesNotMatch(igual.quadro(), /Escreve sim/);
    const indis = montarFluxo();
    await ateProposta(indis, [...PROPOSTA.slice(0, 4), 'DIFF indisponivel']);
    assert.match(indis.quadro(), /Não foi possível comparar/);
    assert.doesNotMatch(indis.quadro(), /Escreve sim/);
    const recusada = montarFluxo();
    await ateProposta(recusada, ['PROPOSTA', 'Proposta recusada: as turmas escolhidas sobrepõem-se.', 'Nada foi escrito.'], { codigo: 1, sinal: null });
    assert.match(recusada.quadro(), /Proposta recusada/);
    assert.match(recusada.quadro(), /Nada foi escrito/);
    assert.doesNotMatch(recusada.quadro(), /Escreve sim/);
});

test('a proposta que falhou sem texto (agendador ativo, erro) mostra a recusa ou o erro, e o botão de escrever não existe', async () => {
    const t = montarFluxo();
    await ateProposta(t, ['Erro: O agendador está em execução (pid 5). Pára-o primeiro.'], { codigo: 1, sinal: null });
    assert.match(t.quadro(), /iA em espera/);
    assert.doesNotMatch(t.quadro(), /Escreve sim/);
});

test('Esc a propor pára o processo; a escrever o Esc espera (não interrompe a escrita); depois de escrever o Esc volta', async () => {
    const a = montarFluxo();
    await a.ate();
    await a.premir('a'); await a.premir(' '); await a.premir(ENTER); await a.premir(ENTER);
    await a.premir(ESC);
    assert.equal(a.f.cancelamentos, 1);
    assert.equal(a.terminou(), 1);
    const b = montarFluxo();
    await ateProposta(b);
    await b.escrever('sim'); await b.premir(ENTER);
    await b.premir(ESC);
    assert.equal(b.f.cancelamentos, 0);
    assert.equal(b.terminou(), 0);
    b.f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await b.premir(ESC);
    assert.equal(b.terminou(), 1);
});

test('agendador ativo, erro e sem UCs: mensagens claras e nada de lista', async () => {
    const a = montarFluxo();
    await a.ate(['Erro: O agendador está em execução (pid 5). Pára-o primeiro.'], { codigo: 1, sinal: null });
    assert.match(a.quadro(), /iA em espera/);
    const b = montarFluxo();
    await b.ate(['Erro: Não foi possível ler a lista de UCs (sem-tabela).'], { codigo: 1, sinal: null });
    assert.match(b.quadro(), /O iA falhou/);
    assert.match(b.quadro(), /sem-tabela/);
    const c = montarFluxo();
    await c.ate(['UCs: 0'], { codigo: 0, sinal: null });
    assert.match(c.quadro(), /sem nenhuma UC/);
    assert.doesNotMatch(c.quadro(), /Escolher UCs/);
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

test('um erro ao lançar mostra só «Não foi possível arrancar», sem a mensagem do erro', async () => {
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar: () => { throw new Error('/casa/segredo/x'); }, aoTerminar() {}, aoEscolher() {}, semMovimento: true }));
    for (const c of 'sim') { a.stdin.write(c); await esperar(); }
    a.stdin.write(ENTER); await esperar();
    const q = semCor(a.lastFrame());
    assert.match(q, /Não foi possível arrancar/);
    assert.doesNotMatch(q, /segredo/);
});

test('terminal pequeno demais: não desenha o ecrã', () => {
    assert.doesNotMatch(vista({ colunas: 40, linhas: 10 }), /Escreve sim/);
});
