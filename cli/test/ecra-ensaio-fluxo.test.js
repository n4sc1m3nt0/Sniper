import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { abrirTurmas, PROPS_DAS_CONFIGURACOES } from './ajudas/abrir-turmas.js';
import { semMoldura } from './ajudas/sem-moldura.js';

// R170 (D116, D178, D179, T5b): o fluxo do ensaio (o «sim» escrito, o processo, o spinner, o Esc) e a tecla `e` no anfitrião.
// Nenhum teste lança o ensaio a sério: o lançador é sempre um falso (regra 2; nada de rede nem de processos).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { App, acaoDaTecla, TECLAS_VIVAS } = await import('../src/app.js');
const { FluxoEnsaio } = await import('../src/ecra-ensaio.js');
const { bloqueioDoEnsaio } = await import('../src/ensaio.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => semMoldura(quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''));
const ENTER = '\r';
const ESC = '\u001B';
const TS = '2026-11-29T10:00:00.000Z';
const RESUMO = [
    `${TS} Resumo do ensaio:`,
    `${TS}   Análise Matemática I: OK`,
    `${TS}   Física: JÁ INSCRITO (já inscrito nesta turma; não ensaiada)`,
    `${TS}   Ensaiadas: 1 de 2; já inscritas (não ensaiadas): 1; falhas: 0.`
];

/** Um lançador falso: guarda os callbacks para o teste os disparar, e conta os cancelamentos. */
function lancadorFalso() {
    const f = { lancamentos: 0, cancelamentos: 0, pedido: null };
    f.lancar = pedido => { f.lancamentos++; f.pedido = pedido; return { cancelar: () => { f.cancelamentos++; }, pid: 1 }; };
    return f;
}
const tecla = (entrada, chave = {}) => ({ tecla: entrada, chave });

// ---- bloqueioDoEnsaio mudou para o núcleo da CLI (ensaio.js); o estilo antigo continua a exportá-lo ----

// ---- o encaminhamento da tecla `e` ----

test('acaoDaTecla: `e` abre o ensaio só no estado, com lançador e fora da janela da hora H (D160)', () => {
    assert.equal(acaoDaTecla({ tecla: 'e', chave: {}, ecra: null, comEnsaio: true }), 'abrir-ensaio');
    assert.equal(acaoDaTecla({ tecla: 'e', chave: {}, ecra: null }), null, 'sem lançador (--demo) não faz nada');
    assert.equal(acaoDaTecla({ tecla: 'e', chave: {}, ecra: null, comEnsaio: true, janela: true }), null, 'perto da hora H o ensaio não abre');
    assert.equal(acaoDaTecla({ tecla: 'e', chave: {}, ecra: 'turmas', comEnsaio: true }), null, 'não abre por cima das turmas');
    for (const ecra of ['ajuda', 'detalhes']) assert.equal(acaoDaTecla({ tecla: 'e', chave: {}, ecra, comEnsaio: true }), 'abrir-ensaio', `abre a partir de ${ecra} (D184, R179)`);
});

test('acaoDaTecla: com o ensaio aberto nenhuma tecla é do anfitrião (nem `q`, nem Esc): o ecrã trata de tudo', () => {
    for (const t of ['q', '?', 'd', '/', 't', 'e', 'c', 's', 'm']) assert.equal(acaoDaTecla({ tecla: t, chave: {}, ecra: 'ensaio', comEnsaio: true, comTurmas: true }), null, t);
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'ensaio', comEnsaio: true }), null);
    assert.equal(acaoDaTecla({ tecla: '', chave: { return: true }, ecra: 'ensaio', comEnsaio: true }), null);
});

test('TECLAS_VIVAS não muda: o `e` só é vivo quando há lançador (como o `t` com a proposta)', () => {
    assert.equal(TECLAS_VIVAS.has('e'), false);
});

// ---- o fluxo ----

function montarFluxo({ bloqueio = null, semMovimento = true, ...resto } = {}) {
    const falso = lancadorFalso();
    let terminou = 0;
    const a = render(h(FluxoEnsaio, { modo: 'simulacao', hora: '10:00:00', colunas: 100, linhas: 30, bloqueio, lancar: falso.lancar, aoTerminar: () => { terminou++; }, semMovimento, ...resto }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, premir, falso, terminou: () => terminou };
}

test('o fluxo: sem «sim» o Enter não lança nada; com «sim» (qualquer caixa, com espaços) lança uma vez', async () => {
    const { a, quadro, premir, falso } = montarFluxo();
    try {
        assert.match(quadro(), /Ensaio · site real/);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 0, 'o Enter vazio não lança');
        await premir('n'); await premir('a'); await premir('o'); await premir(ENTER);
        assert.equal(falso.lancamentos, 0, '«nao» não lança');
        for (let i = 0; i < 3; i++) await premir('\u007F'); // backspace
        for (const c of ' SiM ') await premir(c);
        assert.match(quadro(), /Escreve sim e carrega em Enter para correr:\s+ SiM /);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 1);
        assert.match(quadro(), /Ensaio · a correr/);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 1, 'a correr, o Enter não lança outra vez');
    } finally { a.unmount(); }
});

test('o fluxo: a correr mostra a UC e o registo (sem a hora); no fim mostra o resumo; o Esc depois do fim não cancela nada', async () => {
    const { a, quadro, premir, falso, terminou } = montarFluxo();
    try {
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        assert.match(quadro(), /A arrancar o ensaio/);
        falso.pedido.aoLinha(`${TS}   [Análise Matemática I] a abrir Ver Horário`);
        await esperar(150);
        assert.match(quadro(), /A ensaiar: Análise Matemática I/);
        assert.match(quadro(), /\[Análise Matemática I\] a abrir Ver Horário/);
        assert.doesNotMatch(quadro(), /2026-11-29T10/, 'a hora do registo não se mostra');
        for (const l of RESUMO) falso.pedido.aoLinha(l);
        falso.pedido.aoFim({ codigo: 0, sinal: null });
        await esperar();
        assert.match(quadro(), /Resumo do ensaio/);
        assert.match(quadro(), /1 de 2 ensaiadas · 1 já inscrita · 0 falhas/);
        assert.match(quadro(), /Nada foi inscrito/);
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
        for (const c of 'sim') await a2.premir(c);
        await a2.premir(ENTER);
        await a2.premir(ESC);
        assert.equal(a2.terminou(), 1);
        assert.equal(a2.falso.cancelamentos, 1);
    } finally { a2.a.unmount(); }
    assert.equal(a2.falso.cancelamentos, 1, 'desmontar depois de cancelar não cancela outra vez');
});

test('o fluxo: desmontar com o ensaio a correr pára-o (sair da app não deixa o browser aberto)', async () => {
    const { a, premir, falso } = montarFluxo();
    for (const c of 'sim') await premir(c);
    await premir(ENTER);
    a.unmount();
    assert.equal(falso.cancelamentos, 1);
});

test('o fluxo: um lançador que rebenta mostra «Não foi possível arrancar», sem a mensagem do erro, e deixa voltar', async () => {
    const { a, quadro, premir, terminou } = montarFluxo({ lancar: () => { throw new Error('/home/dono/segredo'); } });
    try {
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        assert.match(quadro(), /Não foi possível arrancar o ensaio/);
        assert.doesNotMatch(quadro(), /segredo|\/home/);
        await premir(ESC);
        assert.equal(terminou(), 1);
    } finally { a.unmount(); }
});

test('o fluxo: com bloqueio mostra o aviso, não deixa escrever nem lançar, e o Esc volta', async () => {
    const { a, quadro, premir, falso, terminou } = montarFluxo({ bloqueio: 'Ainda há 2 grupos de turmas por escolher na proposta.' });
    try {
        assert.match(quadro(), /Ainda há 2 grupos/);
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 0);
        assert.doesNotMatch(quadro(), /A CORRER/);
        await premir(ESC);
        assert.equal(terminou(), 1);
    } finally { a.unmount(); }
});

test('o fluxo: o texto escrito tem no máximo 20 caracteres e o Ctrl e o Tab não escrevem', async () => {
    const { a, quadro, premir } = montarFluxo();
    try {
        for (const c of 'a'.repeat(30)) await premir(c);
        assert.match(quadro(), new RegExp(`a{20}▏`));
        assert.doesNotMatch(quadro(), /a{21}/);
        await premir('\t');
        assert.doesNotMatch(quadro(), /a{20}\t/);
    } finally { a.unmount(); }
});

test('o fluxo: o registo guarda no máximo 500 linhas (as mais recentes): um resumo mais antigo já não conta', async () => {
    const { a, quadro, premir, falso } = montarFluxo();
    try {
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        for (const l of RESUMO) falso.pedido.aoLinha(l);
        for (let i = 0; i < 600; i++) falso.pedido.aoLinha(`${TS}   linha ${i}`);
        falso.pedido.aoFim({ codigo: 0, sinal: null });
        await esperar(150);
        assert.match(quadro(), /terminou sem o resumo final/, 'as linhas do resumo foram empurradas para fora do tampão');
    } finally { a.unmount(); }
});

// ---- a app ----

function montarApp(extra = {}) {
    const falso = lancadorFalso();
    const a = render(h(App, { lancarEnsaio: falso.lancar, lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 0 }), semMovimento: true, ...extra }));
    const quadro = () => semCor(a.lastFrame());
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, quadro, premir, falso };
}

test('a app: o rodapé do estado só mostra `e ensaio` quando há lançador', async () => {
    const com = montarApp();
    try { assert.match(com.quadro(), /e +Ensaio +sem gravar/); } finally { com.a.unmount(); }
    const sem = montarApp({ lancarEnsaio: undefined });
    try { assert.doesNotMatch(sem.quadro(), /e +ensaio/i); } finally { sem.a.unmount(); }
});

test('a app: `e` abre o aviso; escrever sim e Enter lança; Esc cancela e volta ao estado sem fechar a app', async () => {
    const { a, quadro, premir, falso } = montarApp();
    try {
        await premir('e');
        assert.match(quadro(), /Ensaio · site real/);
        for (const c of 'sim') await premir(c); // o `q`, o `t` e o `?` também se escrevem lá dentro
        await premir(ENTER);
        assert.equal(falso.lancamentos, 1);
        await premir(ESC);
        assert.equal(falso.cancelamentos, 1);
        assert.match(quadro(), /Alvos/, 'voltou ao estado');
    } finally { a.unmount(); }
});

test('a app: `q` e `?` escrevem-se no campo do «sim» e não fecham nem abrem nada', async () => {
    const { a, quadro, premir } = montarApp();
    try {
        await premir('e');
        await premir('q'); await premir('?'); await premir('d');
        assert.match(quadro(), /q\?d▏/);
        assert.match(quadro(), /Ensaio · site real/);
    } finally { a.unmount(); }
});

test('a app: com grupos por escolher o `e` mostra o bloqueio, lido ao abrir (não ao arrancar)', async () => {
    let grupos = [];
    const { a, quadro, premir, falso } = montarApp({ lerTurmas: () => ({ erro: null, grupos, jaPreenchidas: 0 }) });
    try {
        grupos = [{ indice: 0, uc: 'X', tipo: null, oferta: ['T1'] }];
        await premir('e');
        assert.match(quadro(), /Ainda há 1 grupo de turmas por escolher/);
        for (const c of 'sim') await premir(c);
        await premir(ENTER);
        assert.equal(falso.lancamentos, 0);
        await premir(ESC);
        grupos = [];
        await premir('e');
        assert.match(quadro(), /Ensaio · site real/, 'reabrir lê outra vez');
    } finally { a.unmount(); }
});

test('a app: sem `lancarEnsaio` (--demo) o `e` não faz nada; com a janela da hora H também não', async () => {
    const sem = montarApp({ lancarEnsaio: undefined });
    try { await sem.premir('e'); assert.match(sem.quadro(), /Alvos/); assert.doesNotMatch(sem.quadro(), /Ensaio/); } finally { sem.a.unmount(); }
});

test('a app: depois do ensaio, as turmas voltam a abrir-se pelas Configurações (o ecrã fechou de verdade)', async () => {
    const { a, quadro, premir } = montarApp({ ...PROPS_DAS_CONFIGURACOES, lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 0 }) });
    try {
        await premir('e'); await premir(ESC);
        await abrirTurmas(premir);
        assert.match(quadro(), /Turmas/);
    } finally { a.unmount(); }
});

// R202 (U3b, D193): colar, Ctrl+U, Ctrl+W e ← → no «sim» do ensaio; desde a R562 (D490) o rato fica do sniper também nos ecrãs de texto.
const COLAR = texto => `\u001B[200~${texto}\u001B[201~`;
const ESQ = '\u001B[D';

test('o fluxo: o «sim» pode colar-se (limpo, sem a mudança de linha) e o Enter do colado não lança', async () => {
    const { a, quadro, premir, falso } = montarFluxo();
    try {
        await premir(COLAR(' SiM\r\n'));
        assert.match(quadro(), /Escreve sim e carrega em Enter para correr:\s+SiM▏/);
        assert.equal(falso.lancamentos, 0, 'o Enter que vinha no colado não conta');
        await premir(ENTER);
        assert.equal(falso.lancamentos, 1);
    } finally { a.unmount(); }
});

test('o fluxo: ← escreve onde está o cursor, Ctrl+U e Ctrl+W apagam, e o campo continua limitado a 20 carateres', async () => {
    const { a, quadro, premir, falso } = montarFluxo();
    try {
        await premir('sm'); await premir(ESQ); await premir('i');
        assert.match(quadro(), /correr:\s+si▏m/);
        await premir('\u0015');
        assert.match(quadro(), /correr:\s+▏m/);
        await premir('\u0017'); await premir('x'); await premir('\u0017');
        assert.match(quadro(), /correr:\s+▏m/, 'Ctrl+W no início não apaga nada');
        await premir(COLAR('y'.repeat(40)));
        assert.match(quadro(), new RegExp(`correr:\\s+${'y'.repeat(20)}▏\\s`), 'o limite vale para o colado e corta o fim');
        assert.equal(falso.lancamentos, 0);
    } finally { a.unmount(); }
});

test('a app: o rato fica ligado no ecrã do ensaio, para a roda não mostrar o que estava no terminal', async () => {
    const chamadas = [];
    const { a, premir } = montarApp({ rato: { ligar: () => chamadas.push('ligar'), desligar: () => chamadas.push('desligar') } });
    try {
        assert.deepEqual(chamadas, ['ligar']);
        await premir('e');
        assert.deepEqual(chamadas, ['ligar'], 'no ensaio também');
        await premir(ESC);
        assert.deepEqual(chamadas, ['ligar'], 'e ao voltar ao estado');
    } finally { a.unmount(); }
    assert.deepEqual(chamadas.slice(-1), ['desligar'], 'e desmontar deixa-o sempre desligado');
});
