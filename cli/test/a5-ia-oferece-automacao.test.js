import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// A5 (D316, D318): depois do config.json escrito (e do modo, A4c-2), o iA oferece a automação do computador (LaunchAgent e despertares) com «sim» próprio,
// o mesmo que o ecrã da Automação já pede. O iA só chama `executarAutomacao('instalar')`: nunca `remover`, nunca outro valor. Tudo falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { FluxoAutopiloto } = await import('../src/ecra-autopiloto.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const UCS = ['UC 01000068 Análise Matemática I', 'UCs: 1'];
const PROPOSTA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];
const PLANO = { ok: true, passos: [{ id: 'logs', texto: 'Criar a pasta dos registos' }, { id: 'plist', texto: 'Escrever o agente do launchd' }, { id: 'despertar', texto: 'Agendar o despertar do Mac' }] };
const DADOS = (estado = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, plano = PLANO) => ({ plano, alvo: { dia: '2027-02-15', hora: '11:00' }, estado });

async function ate({ modoEnv = 'simulacao-escrita', dados = DADOS(), acao, semAutomacao = false, escrito = true, colunas = 100, linhas = 34 } = {}) {
    const f = { pedido: null };
    const lancar = pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; };
    const chamadas = [];
    let sai = 0; let terminou = 0;
    const extra = semAutomacao ? {} : { lerAutomacao: () => { if (dados === 'rebenta') throw new Error('x'); return dados; }, executarAutomacao: (...args) => { chamadas.push(args); return acao ? acao(...args) : { ok: true, despertar: '2027-02-15 10:30', despertares: ['2027-02-15 10:30'] }; } };
    const a = render(h(FluxoAutopiloto, {
        modo: 'simulacao', hora: '10:00:00', colunas, linhas, lancar, aoTerminar: () => { terminou++; }, aoSair: () => { sai++; }, semMovimento: true,
        lerModoEnv: () => modoEnv, escreverModo: () => ({ criado: false, mudou: true }), ...extra
    }));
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
    return { quadro, premir, escrever, chamadas, sai: () => sai, terminou: () => terminou };
}

test('com o modo já em simulação, o iA mostra o que a automação muda, a hora H e pede «sim» próprio', async () => {
    const t = await ate();
    const q = t.quadro();
    assert.match(q, /Automação · hora H/);
    assert.match(q, /Enter instala \(só com sim\)/);
    assert.match(q, /Esc volta/);
    assert.doesNotMatch(q, /volta sem/);
    assert.match(q, /Escrever o agente do launchd/);
    assert.match(q, /Agendar o despertar do Mac/);
    assert.match(q, /2027-02-15 11:00/);
    assert.match(q, /Escreve sim e carrega em Enter para instalar a automação/);
    assert.equal(t.chamadas.length, 0, 'sem «sim» nada se instala');
});

test('o Enter sem «sim» não instala; com «sim» instala uma só vez, só com «instalar», e diz o despertar', async () => {
    const t = await ate();
    await t.premir(ENTER);
    await t.escrever('nao'); await t.premir(ENTER);
    assert.equal(t.chamadas.length, 0);
    for (let i = 0; i < 3; i++) await t.premir('\x7F');
    await t.escrever('SIM'); await t.premir(ENTER); await esperar(200);
    assert.deepEqual(t.chamadas, [['instalar']]);
    const q = t.quadro();
    assert.match(q, /Automação instalada/);
    assert.match(q, /2027-02-15 10:30/);
    assert.doesNotMatch(q, /Escreve sim e carrega em Enter para instalar a automação/);
    await t.premir(ENTER);
    assert.equal(t.chamadas.length, 1, 'um Enter depois de instalar não instala outra vez');
});

test('com o campo do modo por responder (DRY_RUN=false) a automação só aparece depois de a simulação ficar escrita', async () => {
    const t = await ate({ modoEnv: 'gravacao' });
    assert.doesNotMatch(t.quadro(), /instalar a automação/);
    await t.escrever('sim'); await t.premir(ENTER);
    assert.match(t.quadro(), /Simulação escrita no \.env/);
    assert.match(t.quadro(), /Escreve sim e carrega em Enter para instalar a automação/);
    assert.equal(t.chamadas.length, 0);
});

test('uma falha mostra uma frase fixa e o passo; a do despertar diz que o agente ficou', async () => {
    const a = await ate({ acao: () => ({ ok: false, passo: 'plist', motivo: 'segredo\u001B[31m' }) });
    await a.escrever('sim'); await a.premir(ENTER); await esperar(200);
    assert.match(a.quadro(), /Não foi possível escrever o ficheiro do agente/);
    assert.doesNotMatch(a.quadro(), /\u001B/);
    const b = await ate({ acao: () => ({ ok: false, passo: 'despertar' }) });
    await b.escrever('sim'); await b.premir(ENTER); await esperar(200);
    assert.match(b.quadro(), /só o despertar do Mac falhou/);
});

test('o Esc volta sem instalar; a meio da instalação o Esc e o q não fazem nada', async () => {
    const a = await ate();
    await a.premir(ESC);
    assert.equal(a.terminou(), 1);
    assert.equal(a.chamadas.length, 0);
    let acabar;
    const b = await ate({ acao: () => new Promise(r => { acabar = r; }) });
    await b.escrever('sim'); await b.premir(ENTER); await esperar(150);
    assert.match(b.quadro(), /A instalar a automação/);
    await b.premir(ESC); await b.premir('q');
    assert.equal(b.terminou(), 0, 'a meio da instalação o Esc não volta');
    assert.equal(b.sai(), 0);
    acabar({ ok: true, despertar: null }); await esperar(100);
    assert.match(b.quadro(), /Automação instalada/);
});

test('o q é uma letra do campo da automação; depois do resultado o q sai', async () => {
    const t = await ate();
    await t.premir('q');
    assert.equal(t.sai(), 0);
    await t.premir('\x7F');
    await t.escrever('sim'); await t.premir(ENTER); await esperar(200);
    await t.premir('q');
    assert.equal(t.sai(), 1);
});

test('sem automação disponível, com plano recusado, ou já tudo instalado, não há campo: o q sai', async () => {
    const sem = await ate({ semAutomacao: true });
    assert.doesNotMatch(sem.quadro(), /automação/i);
    await sem.premir('q'); assert.equal(sem.sai(), 1);
    const recusado = await ate({ dados: DADOS(undefined, { ok: false, motivo: 'só no macOS' }) });
    assert.doesNotMatch(recusado.quadro(), /instalar a automação/);
    await recusado.premir('q'); assert.equal(recusado.sai(), 1);
    const feita = await ate({ dados: DADOS({ agenteInstalado: true, agenteCarregado: true, despertarAgendado: true }) });
    assert.match(feita.quadro(), /já está instalada/);
    assert.doesNotMatch(feita.quadro(), /Escreve sim e carrega em Enter para instalar a automação/);
    await feita.premir('q'); assert.equal(feita.sai(), 1);
    assert.equal(feita.chamadas.length, 0);
    const aMeio = await ate({ dados: DADOS({ agenteInstalado: true, agenteCarregado: false, despertarAgendado: false }) });
    assert.match(aMeio.quadro(), /Escreve sim e carrega em Enter para instalar a automação/, 'agente instalado mas não carregado: ainda se oferece');
    assert.doesNotMatch(aMeio.quadro(), /já está instalada/);
});

test('com um `lerAutomacao` que rebenta não há oferta e nada rebenta', async () => {
    const t = await ate({ dados: 'rebenta' });
    await t.premir('q');
    assert.equal(t.sai(), 1);
});

test('sem o config escrito («não escrevi») a automação não é oferecida', async () => {
    const t = await ate({ escrito: false });
    assert.doesNotMatch(t.quadro(), /instalar a automação/);
    assert.equal(t.chamadas.length, 0);
});

test('na App: o `lerAutomacao` e o `executarAutomacao` da App chegam ao iA (a oferta aparece e o «sim» instala)', async () => {
    const { App } = await import('../src/app.js');
    const f = { pedido: null, chamadas: [] };
    const a = render(h(App, {
        lancarAutopiloto: pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; },
        escreverCredenciais: () => ({ criado: true }), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        lerModoEnv: () => 'simulacao-escrita', escreverModo: () => ({ criado: false, mudou: false }),
        lerAutomacao: () => DADOS(), executarAutomacao: (...args) => { f.chamadas.push(args); return { ok: true, despertar: '2027-02-15 10:30' }; },
        semMovimento: true
    }));
    const premir = async t => { a.stdin.write(t); await esperar(60); };
    try {
        await premir('i');
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        for (const l of UCS) f.pedido.aoLinha(l);
        f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80);
        await premir(ENTER); await premir(ENTER); // Beta D3: a única UC já vem marcada
        for (const l of PROPOSTA) f.pedido.aoLinha(l);
        f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80); await premir(ENTER); // Beta D4: a proposta não traz a hora H; Enter vazio deixa-a como está
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        f.pedido.aoLinha('Config escrito. Cópia anterior: nenhuma.');
        f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80);
        assert.match(semCor(a.lastFrame()), /Escreve sim e carrega em Enter para instalar a automação/);
        for (const c of 'sim') await premir(c);
        await premir(ENTER); await esperar(250);
        assert.deepEqual(f.chamadas, [['instalar']]);
        assert.match(semCor(a.lastFrame()), /Automação instalada/);
    } finally { a.unmount(); }
});

test('a 80×24 o pedido do «sim» da automação cabe no ecrã, mesmo depois do modo (o pior caso)', async () => {
    const t = await ate({ modoEnv: 'gravacao', colunas: 80, linhas: 24 });
    await t.escrever('sim'); await t.premir(ENTER);
    const q = t.quadro();
    assert.match(q, /Escreve sim e carrega em Enter para instalar a automação/);
    assert.match(q, /Enter instala/);
});
