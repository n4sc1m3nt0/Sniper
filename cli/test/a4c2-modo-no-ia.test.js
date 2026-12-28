import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// A4c-2 (D322, D323): depois do config.json escrito, o iA diz o modo que está no `.env` e, se não for «simulação escrita», pede «sim» próprio para escrever
// `DRY_RUN=true`. Só `true`: o ecrã não tem como pedir `false` (A6). Os lançadores e a escrita são falsos (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');
const { estadoDoModoNoEnv } = await import('../src/entrada.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const UCS = ['UC 01000068 Análise Matemática I', 'UCs: 1'];
const PROPOSTA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];

async function ateAoConfigEscrito({ modoEnv, escreverModo, escrito = true, comModo = true } = {}) {
    const f = { pedido: null };
    const lancar = pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    const chamadas = [];
    let terminou = 0;
    const extra = comModo ? { lerModoEnv: () => modoEnv, escreverModo: (...args) => { chamadas.push(args); return escreverModo ? escreverModo() : { criado: false, mudou: true }; } } : {};
    const a = render(h(FluxoAutopiloto, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, lancar, aoTerminar: () => { terminou++; }, semMovimento: true, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async texto => { for (const c of texto) await premir(c); };
    await escrever('sim'); await premir(ENTER);
    for (const l of UCS) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    await premir(ENTER); await premir(ENTER); // Beta D3: a única UC já vem marcada
    for (const l of PROPOSTA) f.pedido.aoLinha(l);
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(); await premir(ENTER); // Beta D4: a proposta não traz a hora H; Enter vazio deixa-a como está
    await escrever('sim'); await premir(ENTER);
    f.pedido.aoLinha(escrito ? 'Config escrito. Cópia anterior: nenhuma.' : 'Nada escrito: config-invalida');
    f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar();
    return { quadro, premir, escrever, chamadas, terminou: () => terminou };
}

test('com DRY_RUN=false no .env diz que gravaria a sério e pede «sim» próprio para escrever DRY_RUN=true', async () => {
    const t = await ateAoConfigEscrito({ modoEnv: 'gravacao' });
    const q = t.quadro();
    assert.match(q, /Configuração guardada/);
    assert.match(q, /em gravação real/);
    assert.match(q, /GRAVARIA A SÉRIO/);
    assert.match(q, /Escreve sim e carrega em Enter para escrever a simulação no \.env/);
    assert.equal(t.chamadas.length, 0, 'sem «sim» nada se escreve');
});

test('sem DRY_RUN escrito, ou com um valor que não se reconhece, diz-o e pede o «sim»', async () => {
    const a = await ateAoConfigEscrito({ modoEnv: 'nao-escrito' });
    assert.match(a.quadro(), /não tem o modo escrito/);
    assert.match(a.quadro(), /Escreve sim e carrega em Enter para escrever a simulação/);
    const b = await ateAoConfigEscrito({ modoEnv: 'desconhecido' });
    assert.match(b.quadro(), /modo desconhecido/);
    assert.match(b.quadro(), /Escreve sim e carrega em Enter para escrever a simulação/);
});

test('o Enter sem «sim» não escreve; com «sim» escreve uma só vez, sem passar valor nenhum, e diz que ficou', async () => {
    const t = await ateAoConfigEscrito({ modoEnv: 'gravacao' });
    await t.premir(ENTER);
    await t.escrever('nao'); await t.premir(ENTER);
    assert.equal(t.chamadas.length, 0);
    for (let i = 0; i < 3; i++) await t.premir('\x7F');
    await t.escrever('SIM'); await t.premir(ENTER); await t.premir(ENTER);
    assert.deepEqual(t.chamadas, [[]]);
    const q = t.quadro();
    assert.match(q, /Simulação escrita no \.env/);
    assert.doesNotMatch(q, /Escreve sim e carrega em Enter para escrever a simulação/);
});

test('o Esc volta o modo', async () => {
    const t = await ateAoConfigEscrito({ modoEnv: 'gravacao' });
    await t.premir(ESC);
    assert.equal(t.terminou(), 1);
    assert.equal(t.chamadas.length, 0);
});

test('uma falha ao escrever mostra só o código e diz que o .env ficou como estava', async () => {
    const t = await ateAoConfigEscrito({ modoEnv: 'gravacao', escreverModo: () => { const e = new Error('segredo-inventado-xyz'); /** @type {any} */ (e).codigo = 'sem-espaco'; throw e; } });
    await t.escrever('sim'); await t.premir(ENTER);
    const q = t.quadro();
    assert.match(q, /Não foi possível escrever o \.env \(sem-espaco\)/);
    assert.doesNotMatch(q, /segredo-inventado-xyz/);
    assert.match(q, /ficou como estava/);
});

test('com a simulação já escrita (DRY_RUN=true) não há fase do modo', async () => {
    const t = await ateAoConfigEscrito({ modoEnv: 'simulacao-escrita' });
    const q = t.quadro();
    assert.match(q, /Configuração guardada/);
    assert.doesNotMatch(q, /DRY_RUN/);
    await t.escrever('sim'); await t.premir(ENTER);
    assert.equal(t.chamadas.length, 0);
});

test('com o config.json por escrever não se fala do modo', async () => {
    const t = await ateAoConfigEscrito({ modoEnv: 'gravacao', escrito: false });
    assert.doesNotMatch(t.quadro(), /DRY_RUN/);
    assert.equal(t.chamadas.length, 0);
});

test('sem os leitores do modo o ecrã é o de antes', async () => {
    const t = await ateAoConfigEscrito({ comModo: false });
    const q = t.quadro();
    assert.match(q, /Configuração guardada/);
    assert.doesNotMatch(q, /DRY_RUN/);
});

test('estadoDoModoNoEnv: o que o `.env` diz, pela regra do núcleo (D28)', () => {
    assert.equal(estadoDoModoNoEnv(undefined), 'nao-escrito');
    assert.equal(estadoDoModoNoEnv(''), 'nao-escrito');
    assert.equal(estadoDoModoNoEnv('true'), 'simulacao-escrita');
    assert.equal(estadoDoModoNoEnv(' TRUE '), 'simulacao-escrita');
    assert.equal(estadoDoModoNoEnv('false'), 'gravacao');
    assert.equal(estadoDoModoNoEnv('False'), 'gravacao');
    assert.equal(estadoDoModoNoEnv('talvez'), 'desconhecido');
});
