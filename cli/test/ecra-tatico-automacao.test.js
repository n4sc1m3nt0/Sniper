import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R171 (D173 a D175, D178, D179, T6): o ecrã de automação tático (a vista, o «sim»/«remover» escritos, a ação, o Esc) e a tecla `a` no anfitrião.
// Nada toca no sistema: `ler` e `acao` são sempre falsos (regra 2; nada de launchctl, pmset nem osascript).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppTatico, acaoDaTecla } = await import('../src/ecra-tatico.js');
const { FluxoAutomacaoTatico } = await import('../src/ecra-tatico-automacao.js');
const { planoDeInstalacao } = await import('../src/automacao.js');

const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ENTER = '\r';
const ESC = '\u001B';
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const AGORA = new Date(2027, 0, 1);
const VAZIO = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false };
const dadosDe = (estado = VAZIO, extra = {}) => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: AGORA }), estado, alvo: ALVO, ...extra });

function montarFluxo({ dados = dadosDe(), acao, modo = 'simulacao', colunas = 100, linhas = 30, ler } = {}) {
    const chamadas = [];
    const ocupacoes = [];
    let terminou = 0;
    const f = acao ?? (() => ({ ok: true, despertar: '02/15/27 09:30:00', aviso: null }));
    const a = render(h(FluxoAutomacaoTatico, { modo, hora: '10:00:00', colunas, linhas, ler: ler ?? (() => dados), acao: qual => { chamadas.push(qual); return f(qual); }, aoOcupar: o => ocupacoes.push(o), aoTerminar: () => { terminou++; } }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    const escrever = async txt => { for (const c of txt) await premir(c); };
    return { a, chamadas, ocupacoes, premir, escrever, quadro: () => semCor(a.lastFrame() ?? ''), terminou: () => terminou };
}

// ---- o encaminhamento da tecla `a` ----

test('acaoDaTecla: `a` abre a automação só no estado e com automação disponível', () => {
    assert.equal(acaoDaTecla({ tecla: 'a', chave: {}, ecra: null, comAutomacaoTecla: true }), 'abrir-automacao');
    assert.equal(acaoDaTecla({ tecla: 'a', chave: {}, ecra: null }), null, 'sem automação (--demo, fora do macOS) não faz nada');
    for (const ecra of ['turmas', 'ensaio']) assert.equal(acaoDaTecla({ tecla: 'a', chave: {}, ecra, comAutomacaoTecla: true }), null, `não abre por cima de ${ecra}`);
    for (const ecra of ['ajuda', 'detalhes']) assert.equal(acaoDaTecla({ tecla: 'a', chave: {}, ecra, comAutomacaoTecla: true }), 'abrir-automacao', `abre a partir de ${ecra} (D184, R179)`);
});

test('acaoDaTecla: com a automação aberta nenhuma tecla é do anfitrião (nem `q` nem Esc)', () => {
    for (const t of ['q', '?', 'd', ':', 't', 'e', 'a', 's']) assert.equal(acaoDaTecla({ tecla: t, chave: {}, ecra: 'automacao', comAutomacaoTecla: true }), null, t);
    assert.equal(acaoDaTecla({ tecla: '', chave: { escape: true }, ecra: 'automacao', comAutomacaoTecla: true }), null);
});

// ---- a vista do plano ----

test('plano: diz o que vai mudar, a hora H, o despertar e o estado atual, e pede «sim»', () => {
    const { a, quadro } = montarFluxo();
    try {
        const q = quadro();
        assert.match(q, /AUTOMAÇÃO/);
        assert.match(q, /LaunchAgents/);
        assert.match(q, /2027-02-15 11:00:00/);
        assert.match(q, /02\/15\/27 09:30:00/);
        assert.match(q, /palavra-passe do administrador/);
        assert.match(q, /Escreve sim/);
        assert.doesNotMatch(q, /remover/i, 'nada instalado, nada para remover');
    } finally { a.unmount(); }
});

test('plano: em simulação diz que o agendador não grava; em gravação real avisa a sério', () => {
    const s = montarFluxo({ modo: 'simulacao' });
    const g = montarFluxo({ modo: 'gravacao' });
    try {
        assert.match(s.quadro(), /não grava nada/i);
        assert.match(g.quadro(), /GRAVAÇÃO REAL/);
        assert.match(g.quadro(), /a sério/);
    } finally { s.a.unmount(); g.a.unmount(); }
});

test('plano: com algo instalado oferece «remover»; o estado mostra o que já está feito', () => {
    const { a, quadro } = montarFluxo({ dados: dadosDe({ agenteInstalado: true, agenteCarregado: true, despertarAgendado: false }) });
    try {
        assert.match(quadro(), /ou remover para tirar/);
        assert.match(quadro(), /✓ agente instalado/);
        assert.match(quadro(), /○ despertar agendado/);
    } finally { a.unmount(); }
});

test('plano: a 80×24, com aviso e remover, o pedido e o rodapé continuam à vista', () => {
    const dados = dadosDe({ agenteInstalado: true, agenteCarregado: true, despertarAgendado: true }, { plano: planoDeInstalacao({ plataforma: 'darwin', alvo: null, agora: AGORA }) });
    const { a, quadro } = montarFluxo({ dados, colunas: 80, linhas: 24 });
    try {
        assert.match(quadro(), /Escreve sim/);
        assert.match(quadro(), /Esc volta/);
    } finally { a.unmount(); }
});

test('abaixo de 80×24 diz o tamanho de que precisa, sem desenhar o plano', () => {
    const { a, quadro } = montarFluxo({ colunas: 60, linhas: 20 });
    try { assert.doesNotMatch(quadro(), /Escreve sim/); } finally { a.unmount(); }
});

test('sem plano possível (fora do macOS) mostra o motivo e só o Esc; sem leitura mostra o erro fixo', async () => {
    const fora = montarFluxo({ dados: { plano: planoDeInstalacao({ plataforma: 'linux', alvo: ALVO, agora: AGORA }), estado: null, alvo: null } });
    try {
        assert.match(fora.quadro(), /só existe no macOS/);
        await fora.escrever('sim'); await fora.premir(ENTER); await esperar(250);
        assert.equal(fora.chamadas.length, 0);
    } finally { fora.a.unmount(); }
    const rebenta = montarFluxo({ ler: () => { throw new Error('/home/dono/segredo'); } });
    try {
        assert.match(rebenta.quadro(), /Não consegui ler o estado do computador/);
        assert.doesNotMatch(rebenta.quadro(), /segredo|\/home/);
    } finally { rebenta.a.unmount(); }
});

// ---- o fluxo ----

test('sem «sim» nada corre; com «sim» e Enter corre uma só vez a instalação', async () => {
    const { a, chamadas, premir, escrever } = montarFluxo();
    try {
        await premir(ENTER);
        await escrever('talvez'); await premir(ENTER);
        assert.deepEqual(chamadas, []);
        for (let i = 0; i < 6; i++) await premir('\u007F');
        await escrever('sim'); await premir(ENTER); await esperar(250);
        await escrever('sim'); await premir(ENTER);
        assert.deepEqual(chamadas, ['instalar']);
    } finally { a.unmount(); }
});

test('«remover» só vale quando há algo para tirar', async () => {
    const sem = montarFluxo();
    try { await sem.escrever('remover'); await sem.premir(ENTER); await esperar(250); assert.deepEqual(sem.chamadas, []); } finally { sem.a.unmount(); }
    const com = montarFluxo({ dados: dadosDe({ agenteInstalado: true, agenteCarregado: false, despertarAgendado: false }), acao: () => ({ ok: true }) });
    try {
        await com.escrever('remover'); await com.premir(ENTER); await esperar(250);
        assert.deepEqual(com.chamadas, ['remover']);
        assert.match(com.quadro(), /AUTOMAÇÃO REMOVIDA/);
    } finally { com.a.unmount(); }
});

test('fim com sucesso: passos feitos, o despertar e o lembrete da corrente; o Esc volta', async () => {
    const { a, escrever, premir, quadro, terminou } = montarFluxo();
    try {
        await escrever('sim'); await premir(ENTER); await esperar(250);
        assert.match(quadro(), /PRONTO/);
        assert.match(quadro(), /Mac acorda às 02\/15\/27 09:30:00/);
        assert.match(quadro(), /à corrente e a tampa aberta/);
        await premir(ESC);
        assert.equal(terminou(), 1);
    } finally { a.unmount(); }
});

test('a correr: mostra o contador, avisa que está ocupado e o Esc não fecha; ao acabar liberta', async () => {
    let acabar;
    const acao = () => new Promise(r => { acabar = r; });
    const { a, escrever, premir, quadro, terminou, ocupacoes } = montarFluxo({ acao });
    try {
        await escrever('sim'); await premir(ENTER); await esperar(150);
        assert.match(quadro(), /A INSTALAR/);
        assert.match(quadro(), /À espera há \d+ s/);
        assert.equal(ocupacoes.at(-1), true);
        await premir(ESC);
        assert.equal(terminou(), 0, 'o Esc está desligado enquanto a ação corre');
        acabar({ ok: true, despertar: null });
        await esperar(100);
        assert.equal(ocupacoes.at(-1), false);
        assert.match(quadro(), /O despertar do Mac não ficou agendado/);
        await premir(ESC);
        assert.equal(terminou(), 1);
    } finally { a.unmount(); }
});

test('falha: mostra o passo que falhou com a frase fixa e o motivo limpo de escapes; o despertar tem frase própria', async () => {
    const plist = montarFluxo({ acao: () => ({ ok: false, passo: 'plist', motivo: 'EACCES \u001B[31mvermelho\u001B[0m' }) });
    try {
        await plist.escrever('sim'); await plist.premir(ENTER); await esperar(250);
        assert.match(plist.quadro(), /NÃO FICOU TUDO FEITO/);
        assert.match(plist.quadro(), /Não consegui escrever o ficheiro do agente/);
        assert.match(plist.quadro(), /EACCES vermelho/);
        assert.doesNotMatch(plist.a.lastFrame(), /\u001B\[31mvermelho/, 'o escape do site não passa');
        assert.match(plist.quadro(), /✗/);
    } finally { plist.a.unmount(); }
    const desp = montarFluxo({ acao: () => ({ ok: false, passo: 'despertar', motivo: 'cancelado' }) });
    try {
        await desp.escrever('sim'); await desp.premir(ENTER); await esperar(250);
        assert.match(desp.quadro(), /só o despertar do Mac falhou/);
    } finally { desp.a.unmount(); }
});

test('uma ação que rebenta mostra o motivo (limpo) e deixa voltar; fechar a meio não desenha nada depois', async () => {
    const r = montarFluxo({ acao: () => { throw new Error('boom'); } });
    try {
        await r.escrever('sim'); await r.premir(ENTER); await esperar(250);
        assert.match(r.quadro(), /NÃO FICOU TUDO FEITO/);
        await r.premir(ESC);
        assert.equal(r.terminou(), 1);
    } finally { r.a.unmount(); }
});

test('fechar o ecrã antes da ação arrancar cancela-a: nada corre no sistema depois de sair', async () => {
    const { a, escrever, premir, chamadas } = montarFluxo();
    await escrever('sim'); await premir(ENTER);
    a.unmount();
    await esperar(250);
    assert.deepEqual(chamadas, []);
});

test('o ecrã ocupado liberta-se ao acabar (o Esc do anfitrião volta a valer)', async () => {
    const { a, escrever, premir, ocupacoes } = montarFluxo();
    try {
        await escrever('sim'); await premir(ENTER); await esperar(250);
        assert.deepEqual(ocupacoes, [true, false]);
    } finally { a.unmount(); }
});

test('o texto escrito tem no máximo 20 caracteres e o Tab não escreve', async () => {
    const { a, escrever, premir, quadro } = montarFluxo();
    try {
        await escrever('a'.repeat(30));
        assert.match(quadro(), /a{20}▏/);
        assert.doesNotMatch(quadro(), /a{21}/);
        await premir('\t');
        assert.match(quadro(), /a{20}▏/);
    } finally { a.unmount(); }
});

// ---- a app ----

function montarApp(extra = {}) {
    const chamadas = [];
    const a = render(h(AppTatico, { lerAutomacao: () => dadosDe(), executarAutomacao: qual => { chamadas.push(qual); return { ok: true, despertar: null }; }, ...extra }));
    const premir = async t => { a.stdin.write(t); await esperar(); };
    return { a, chamadas, premir, quadro: () => semCor(a.lastFrame() ?? '') };
}

test('a app: o rodapé do estado só mostra `a automação` quando há automação', () => {
    const com = montarApp();
    try { assert.match(com.quadro(), /a automação/); } finally { com.a.unmount(); }
    const sem = montarApp({ lerAutomacao: undefined, executarAutomacao: undefined });
    try { assert.doesNotMatch(sem.quadro(), /a automação/); } finally { sem.a.unmount(); }
});

test('a app: `a` abre o plano; `q` e `?` escrevem-se no campo; Esc volta ao estado sem fechar a app e sem executar nada', async () => {
    const { a, quadro, premir, chamadas } = montarApp();
    try {
        await premir('a');
        assert.match(quadro(), /AUTOMAÇÃO/);
        await premir('q'); await premir('?');
        assert.match(quadro(), /q\?▏/);
        assert.match(quadro(), /AUTOMAÇÃO/, 'a app não fechou');
        await premir(ESC);
        assert.match(quadro(), /ALVOS/);
        assert.deepEqual(chamadas, []);
    } finally { a.unmount(); }
});

test('a app: `a` instala com «sim» e lê o estado do computador de cada vez que abre', async () => {
    let leituras = 0;
    const { a, premir, chamadas, quadro } = montarApp({ lerAutomacao: () => { leituras++; return dadosDe(); } });
    try {
        await premir('a');
        for (const c of 'sim') await premir(c);
        await premir(ENTER); await esperar(250);
        assert.deepEqual(chamadas, ['instalar']);
        assert.match(quadro(), /PRONTO/);
        await premir(ESC); await premir('a');
        assert.equal(leituras, 2);
    } finally { a.unmount(); }
});

// ---- a entrada ----

const { executar } = await import('../src/entrada.js');
const { EventEmitter } = await import('node:events');
const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write() { return true; }, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function correrEntrada(argv, lerAutomacao) {
    const props = [];
    await executar({
        argv, env: { TERM: 'xterm-256color', COLORTERM: 'truecolor' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTurmas: () => ({ erro: null, grupos: [], jaPreenchidas: 0 }), lerAutomacao,
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }),
        criarElemento: () => null, criarElementoTatico: p => { props.push(p); return null; }
    });
    return props[0];
}

test('entrada --tatico: só passa a automação onde ela existe (plano ok); o `--demo` e os sistemas sem plano nunca a passam', async () => {
    const ler = () => dadosDe();
    const p = await correrEntrada(['--tatico', '--cores', '24'], ler);
    assert.equal(p.lerAutomacao, ler);
    assert.equal(typeof p.executarAutomacao, 'function');
    const fora = await correrEntrada(['--tatico', '--cores', '24'], () => ({ plano: { ok: false } }));
    assert.equal(fora.lerAutomacao, undefined);
    assert.equal(fora.executarAutomacao, undefined);
    const demo = await correrEntrada(['--tatico', '--demo', '--cores', '24'], ler);
    assert.equal(demo.lerAutomacao, undefined);
});

test('o rodapé do modelo puro (sem `vivas`) não traz `a automação`; com todas as teclas vivas a 80×24 traz, e o `q fechar` continua lá (cortado só no fim)', async () => {
    const { EcraTatico } = await import('../src/ecra-tatico.js');
    const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
    const puro = render(h(EcraTatico, { estado: ESTADOS_TATICOS[0], colunas: 100, linhas: 30 }));
    const todas = render(h(EcraTatico, { estado: ESTADOS_TATICOS[0], colunas: 80, linhas: 24, vivas: new Set(['?', 'd', ':', 'q', 't', 'e', 'a']) }));
    try {
        assert.doesNotMatch(semCor(puro.lastFrame()), /a automação/);
        assert.match(semCor(todas.lastFrame()), /a automação\s+q fechar/);
    } finally { puro.unmount(); todas.unmount(); }
});

test('D180 (R172): a 80×24 com a `a` viva o rodapé acaba em «q fechar» sem cortes; sem a `a` mantém «(o bot continua)»; no ecrã completo a frase fica sempre', async () => {
    const { EcraTatico } = await import('../src/ecra-tatico.js');
    const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
    const quadro = (colunas, linhas, vivas) => { const r = render(h(EcraTatico, { estado: ESTADOS_TATICOS[0], colunas, linhas, vivas })); const q = semCor(r.lastFrame()); r.unmount(); return q; };
    const todas = new Set(['?', 'd', ':', 'q', 't', 'e', 'a']);
    const semA = new Set(['?', 'd', ':', 'q', 't', 'e']);
    const compactoComA = quadro(80, 24, todas);
    assert.match(compactoComA, /a automação\s+q fechar\s*$/m);
    assert.doesNotMatch(compactoComA, /o bot/);
    assert.match(quadro(80, 24, semA), /q fechar \(o bot continua\)/, 'sem a `a` cabe inteira');
    assert.match(quadro(100, 30, todas), /a automação\s+q fechar \(o bot continua\)/, 'no ecrã completo cabe sempre');
});

// R202 (U3b, D193): colar e editar o «sim» e o «remover» da automação.
const COLAR = texto => `\u001B[200~${texto}\u001B[201~`;

test('colar «sim» (com a mudança de linha) e Enter instala; Ctrl+U apaga o que estava escrito', async () => {
    const { a, chamadas, premir, escrever } = montarFluxo();
    try {
        await escrever('talvez');
        await premir('\u0015');
        await premir(COLAR(' si\nm\r\n')); await esperar(250);
        assert.deepEqual(chamadas, [], 'o Enter do colado não instala sozinho');
        await premir(ENTER); await esperar(250);
        assert.deepEqual(chamadas, ['instalar']);
    } finally { a.unmount(); }
});

test('colar «remover» só remove quando há algo para tirar', async () => {
    const com = montarFluxo({ dados: dadosDe({ agenteInstalado: true, agenteCarregado: false, despertarAgendado: false }), acao: () => ({ ok: true }) });
    try {
        await com.premir(COLAR('remover\r\n')); await esperar(250);
        assert.deepEqual(com.chamadas, [], 'o Enter do colado não remove sozinho');
        await com.premir(ENTER); await esperar(250);
        assert.deepEqual(com.chamadas, ['remover']);
    } finally { com.a.unmount(); }
    const sem = montarFluxo();
    try {
        await sem.premir(COLAR('remover')); await sem.premir(ENTER); await esperar(250);
        assert.deepEqual(sem.chamadas, []);
    } finally { sem.a.unmount(); }
});
