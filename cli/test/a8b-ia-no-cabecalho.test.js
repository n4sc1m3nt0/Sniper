import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// A8b (D326): o cabeçalho de TODOS os ecrãs mostra `iA ●` (na cor do iA, U13) enquanto a automação do computador estiver ligada. A App lê o sinal uma vez ao arrancar
// e depois de cada ação da automação (`instalar` ou `remover`, venha do iA ou do ecrã da Automação), nunca de segundo a segundo. Tudo falso (regras 1 e 2).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { Box } = await import('ink');
const { App } = await import('../src/app.js');
const { Cabecalho, SinalDoIAContext, TrilhoContext } = await import('../src/pecas.js');
const { ASPETO } = await import('../src/aspeto.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const LIGADA = { agenteInstalado: true, agenteCarregado: true, despertarAgendado: true, despertaresAgendados: 1 };
const DESLIGADA = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false, despertaresAgendados: 0 };
const PLANO = { ok: true, passos: [{ id: 'plist', texto: 'Escrever o agente do launchd' }, { id: 'despertar', texto: 'Agendar o despertar do Mac' }], despertar: '02/15/27 10:30:00', despertares: ['02/15/27 10:30:00'] };
const dadosCom = estado => ({ plano: PLANO, alvo: { dia: '2027-02-15', hora: '11:00' }, alvos: [{ dia: '2027-02-15', hora: '11:00' }], estado });
const UCS = ['UC 01000068 Análise Matemática I', 'UCs: 1'];
const PROPOSTA = ['PROPOSTA', 'Física T: T1  (seg 10h; vagas 5)', 'Proposta escrita em /pasta/config.proposto.json. O config.json não foi alterado.', 'DIFF + Beta: TP: TP1'];
const primeiraLinha = quadro => quadro.split('\n').find(l => l.includes('sniper')) ?? '';

function abrir({ estado = DESLIGADA, semLeitor = false, executar } = {}) {
    const f = { estado, leituras: 0, chamadas: [], pedido: null };
    const props = {
        lancarAutopiloto: pedido => { f.pedido = pedido; return { cancelar() {}, pid: 1 }; },
        escreverCredenciais: () => ({ criado: true }), relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }),
        lerModoEnv: () => 'simulacao-escrita', escreverModo: () => ({ criado: false, mudou: false }), semMovimento: true, intervaloMs: 40
    };
    if (!semLeitor) {
        props.lerAutomacao = () => { f.leituras++; return dadosCom(f.estado); };
        props.executarAutomacao = (...args) => { f.chamadas.push(args); if (executar) return executar(f, ...args); f.estado = args[0] === 'remover' ? DESLIGADA : LIGADA; return { ok: true, despertar: '02/15/27 10:30:00', despertares: ['02/15/27 10:30:00'] }; };
    }
    const a = render(h(App, props));
    const quadro = () => semCor(a.lastFrame() ?? '');
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async txt => { for (const c of txt) await premir(c); };
    return { f, a, quadro, premir, escrever };
}

async function ateAoFimDoIA(t) {
    await t.premir('i'); await t.escrever('sim'); await t.premir(ENTER);
    for (const l of UCS) t.f.pedido.aoLinha(l);
    t.f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80);
    await t.premir(ENTER); await t.premir(ENTER); // Beta D3: a única UC já vem marcada
    for (const l of PROPOSTA) t.f.pedido.aoLinha(l);
    t.f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80); await t.premir(ENTER); // Beta D4: a proposta não traz a hora H; Enter vazio deixa-a como está
    await t.escrever('sim'); await t.premir(ENTER);
    t.f.pedido.aoLinha('Config escrito. Cópia anterior: nenhuma.');
    t.f.pedido.aoFim({ codigo: 0, sinal: null }); await esperar(80);
}

test('com a automação ligada o cabeçalho do Estado mostra `iA ●`; desligada, não mostra nada do iA', async () => {
    const ligada = abrir({ estado: LIGADA });
    try { await esperar(120); assert.match(primeiraLinha(ligada.quadro()), /sniper.*iA ●/); } finally { ligada.a.unmount(); }
    const desligada = abrir({ estado: DESLIGADA });
    try { await esperar(120); assert.doesNotMatch(primeiraLinha(desligada.quadro()), /iA ●/); } finally { desligada.a.unmount(); }
});

test('sem `lerAutomacao` (fora do macOS) não há indicador e nada rebenta', async () => {
    const t = abrir({ semLeitor: true });
    try { await esperar(120); assert.doesNotMatch(primeiraLinha(t.quadro()), /iA ●/); assert.match(primeiraLinha(t.quadro()), /sniper/); } finally { t.a.unmount(); }
});

test('lê o sinal uma só vez ao arrancar: o relógio da App (a cada 40 ms) não volta a lê-lo', async () => {
    const t = abrir({ estado: LIGADA });
    try { await esperar(400); assert.equal(t.f.leituras, 1); } finally { t.a.unmount(); }
});

test('depois de o iA instalar a automação, o cabeçalho passa a mostrar `iA ●` (uma leitura nova, só por causa da ação)', async () => {
    const t = abrir({ estado: DESLIGADA });
    try {
        await esperar(120);
        assert.doesNotMatch(primeiraLinha(t.quadro()), /iA ●/);
        const antes = t.f.leituras;
        await ateAoFimDoIA(t);
        await t.escrever('sim'); await t.premir(ENTER); await esperar(300);
        assert.deepEqual(t.f.chamadas, [['instalar']]);
        assert.match(primeiraLinha(t.quadro()), /iA ●/);
        assert.ok(t.f.leituras > antes, 'leu outra vez depois da ação');
        // o iA leu o plano uma vez ao chegar ao «feito» e o sinal uma vez depois da ação: nada de leituras ao ritmo do relógio
        assert.ok(t.f.leituras - antes <= 3, `leituras a mais: ${t.f.leituras - antes}`);
    } finally { t.a.unmount(); }
});

test('depois de remover pelo ecrã da Automação, o `iA ●` desaparece do cabeçalho', async () => {
    const t = abrir({ estado: LIGADA });
    try {
        await esperar(120);
        assert.match(primeiraLinha(t.quadro()), /iA ●/);
        await t.premir('i'); // o aviso do iA
        await t.premir('a'); await esperar(150); // o controlo manual: a Automação
        assert.match(t.quadro(), /remover/i);
        await t.escrever('remover'); await t.premir(ENTER); await esperar(400);
        assert.deepEqual(t.f.chamadas, [['remover']]);
        assert.doesNotMatch(primeiraLinha(t.quadro()), /iA ●/);
    } finally { t.a.unmount(); }
});

test('uma ação que falha também relê o sinal (o computador pode ter mudado a meio) e nunca rebenta a App', async () => {
    const t = abrir({ estado: DESLIGADA, executar: (f) => { f.estado = LIGADA; throw new Error('launchctl rebentou'); } });
    try {
        await esperar(120);
        await ateAoFimDoIA(t);
        await t.escrever('sim'); await t.premir(ENTER); await esperar(300);
        assert.match(primeiraLinha(t.quadro()), /iA ●/);
    } finally { t.a.unmount(); }
});

test('a 80 colunas o `iA ●` e a hora ficam; o que se corta é o trilho, nunca o indicador nem a hora', () => {
    const trilho = ['Estado', 'Configurações', 'Automação', 'Um nome de ecrã muito comprido para obrigar a cortar o trilho'];
    const a = render(h(SinalDoIAContext.Provider, { value: true }, h(TrilhoContext.Provider, { value: trilho },
        h(Box, { flexDirection: 'column', width: 80 }, ...Cabecalho({ estado: { modo: 'gravacao', hora: '10:00:00', demonstracao: true }, interior: 78 })))));
    const linha = semCor(a.lastFrame()).split('\n')[0];
    assert.ok(linha.length <= 80, `a linha tem ${linha.length} colunas`);
    assert.match(linha, /sniper/);
    assert.match(linha, /iA ●/);
    assert.match(linha, /10:00:00/);
    a.unmount();
});

test('o `iA ●` leva a cor do iA e é texto (não depende só da cor); sem o contexto o cabeçalho é o de sempre', () => {
    const [r, g, b] = [ASPETO.ia.slice(1, 3), ASPETO.ia.slice(3, 5), ASPETO.ia.slice(5, 7)].map(x => parseInt(x, 16));
    const com = render(h(SinalDoIAContext.Provider, { value: true }, h(Box, { flexDirection: 'column', width: 80 }, ...Cabecalho({ estado: { modo: 'simulacao', hora: '10:00:00' }, interior: 78 }))));
    assert.ok(com.lastFrame().includes(`\u001B[38;2;${r};${g};${b}m`), 'a cor do iA');
    assert.match(semCor(com.lastFrame()), /iA ●/);
    com.unmount();
    const sem = render(h(Box, { flexDirection: 'column', width: 80 }, ...Cabecalho({ estado: { modo: 'simulacao', hora: '10:00:00' }, interior: 78 })));
    assert.doesNotMatch(semCor(sem.lastFrame()), /iA/);
    sem.unmount();
});
