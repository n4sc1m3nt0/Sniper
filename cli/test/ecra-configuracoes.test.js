// R181, fatia N5 (D184, R177): o ecrã de Configurações, aberto pela tecla `c` do estado. Quatro linhas: credenciais e automação abrem o ecrã que já existe
// (e o Esc volta às Configurações); o modo e a hora H só se mostram (D187: não há ecrã que os mude, e passar a gravação real é um ato do dono).
// Nada aqui grava, instala ou lança: abrir, andar e fechar nunca confirmam nada.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { painelDe, opcaoEscolhida } from './ajudas/paineis.js';
import { createElement as h } from 'react';
import { planoDeInstalacao } from '../src/automacao.js';

const { render } = await import('ink-testing-library');
const { App, acaoDaTecla, EcraEstado } = await import('../src/app.js');
const { EcraConfiguracoes, FluxoConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
const semCor = quadro => quadro.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const ultimaLinha = quadro => semCor(quadro).split('\n').filter(l => l.trim()).at(-1);
const ENTER = '\r';
const ESC = '\u001B';
const BAIXO = '\u001B[B';
const CIMA = '\u001B[A';
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const CRED_SIM = { utilizador: true, palavraPasse: true };
const CRED_NAO = { utilizador: false, palavraPasse: false };
const automacao = () => ({ plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: new Date(2027, 0, 1) }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: ALVO });
const vista = (props, colunas = 100, linhas = 30) => semCor(render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: CRED_SIM, comAutomacao: true, colunas, linhas, ...props })).lastFrame());

// ---- o encaminhamento ----

test('acaoDaTecla: `c` abre as Configurações do estado, da ajuda e dos detalhes, só com Configurações disponíveis (D184, regra 5)', () => {
    for (const ecra of [null, 'ajuda', 'detalhes']) {
        assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra, comConfiguracoes: true }), 'abrir-configuracoes', String(ecra));
        assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra }), null, `${ecra}: sem Configurações a tecla não faz nada`);
    }
});

test('acaoDaTecla: `c` não abre nada por cima dos ecrãs com campo ou estado a meio, e no arranque continua a abrir as credenciais', () => {
    for (const ecra of ['turmas', 'ensaio', 'automacao', 'credenciais']) assert.notEqual(acaoDaTecla({ tecla: 'c', chave: {}, ecra, comConfiguracoes: true }), 'abrir-configuracoes', ecra);
    assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra: 'paleta', comConfiguracoes: true }), 'paleta-tecla', 'na paleta escreve-se');
    assert.equal(acaoDaTecla({ tecla: 'c', chave: {}, ecra: 'arranque', comFluxo: true, comConfiguracoes: true }), 'abrir-credenciais');
});

test('acaoDaTecla: dentro das Configurações só o Esc volta; as outras teclas são do ecrã (D189)', () => {
    const a = (tecla, chave = {}) => acaoDaTecla({ tecla, chave, ecra: 'configuracoes', comConfiguracoes: true, comTurmas: true, comEnsaio: true, comAutomacaoTecla: true });
    assert.equal(a('', { escape: true }), 'fechar-ecra');
    assert.equal(a('q'), null);
    for (const t of ['?', 'd', '/', 't', 'e', 'a', 'c', 's']) assert.equal(a(t), null, t);
    assert.equal(a('', { return: true }), null);
    assert.equal(a('', { rightArrow: true }), null, 'as setas não mudam o índice do estado por baixo');
});

// ---- a vista ----

test('vista: mostra as quatro linhas com o que cada uma tem, e diz que o modo e a hora H só se leem', () => {
    const v = vista({});
    assert.match(painelDe(v, 'Conta').texto, /Utilizador ✓ guardado Palavra-passe ✓ guardado/);
    assert.match(painelDe(v, 'Modo').texto, /simulação Alteração manual/);
    assert.match(painelDe(v, 'Hora H').texto, /às 16:46|16:46 Alteração manual/);
    assert.ok(painelDe(v, 'Arranque automático'));
    const lista = vista({}, 80, 24);
    assert.match(lista, /Configurações/);
    assert.match(lista, /Credenciais.*utilizador ✓.*palavra-passe ✓/);
    assert.equal((lista.match(/só leitura/g) ?? []).length, 2, 'o modo e a hora H, e só esses');
    assert.match(painelDe(vista({ credenciais: { utilizador: true, palavraPasse: false } }), 'Conta').texto, /Utilizador ✓ guardado Palavra-passe ✗ em falta/);
    assert.match(painelDe(vista({ modo: 'gravacao' }), 'Modo').texto, /gravação real/);
    assert.match(painelDe(vista({ horaH: '--:--' }), 'Hora H').texto, /sem dados/);
});

test('vista: sem leitor das credenciais ou sem agente as linhas dizem «indisponível» em vez de prometer', () => {
    const v = vista({ credenciais: null, comAutomacao: false });
    assert.match(painelDe(v, 'Conta').texto, /indisponível/);
    assert.match(painelDe(v, 'Arranque automático').texto, /indisponível/);
    assert.doesNotMatch(painelDe(v, 'Conta').texto, /✓/);
});

test('vista: o cursor marca a linha, e o rodapé diz como abrir, voltar e sair, a 80×24 também', () => {
    assert.match(vista({ cursor: 2 }, 80, 24), /❯ Hora H/);
    assert.equal(opcaoEscolhida(vista({ cursor: 2 })), 'Hora H');
    for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
        const rodape = vista({}, colunas, linhas).split('\n').filter(l => l.trim()).at(-1);
        for (const t of [/↑↓(?:←→)? move/, /Enter abre/, /Esc volta/, /Ctrl\+C sair/]) assert.match(rodape, t, `${colunas}×${linhas}`);
    }
    assert.match(vista({}, 70, 20), /Precisa de 80×24/);
});

// ---- o ecrã com teclado ----

function montarFluxo(props = {}) {
    const abertos = [];
    const a = render(h(FluxoConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: CRED_SIM, comAutomacao: true, aoAbrir: q => abertos.push(q), colunas: 100, linhas: 30, ...props }));
    return { a, abertos, quadro: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
}

test('fluxo: ↑↓ movem o cursor sem passar dos extremos; Enter abre as credenciais e a automação, e nada abre no modo nem na hora H', async () => {
    const m = montarFluxo();
    try {
        await m.premir(CIMA);
        assert.equal(opcaoEscolhida(m.quadro()), 'Conta');
        await m.premir(ENTER);
        assert.deepEqual(m.abertos, ['credenciais']);
        await m.premir(BAIXO); await m.premir(ENTER); // modo
        await m.premir(BAIXO); await m.premir(ENTER); // hora H
        assert.deepEqual(m.abertos, ['credenciais'], 'o modo e a hora H não abrem nada');
        await m.premir(BAIXO); await m.premir(BAIXO);
        assert.equal(opcaoEscolhida(m.quadro()), 'Arranque automático');
        await m.premir(ENTER);
        assert.deepEqual(m.abertos, ['credenciais', 'automacao']);
        await m.premir(BAIXO); await m.premir(ENTER); // R549: Vagas; sem a opção lida não abre
        assert.equal(opcaoEscolhida(m.quadro()), 'Vagas');
        await m.premir(BAIXO); await m.premir(ENTER); // R563: Verificação
        assert.equal(opcaoEscolhida(m.quadro()), 'Verificação diária');
        await m.premir(BAIXO); await m.premir(BAIXO); await m.premir(ENTER); // R591: a limpeza, a última; sem quem limpe não abre
        assert.equal(opcaoEscolhida(m.quadro()), 'Limpar configurações');
        assert.deepEqual(m.abertos, ['credenciais', 'automacao']);
    } finally { m.a.unmount(); }
});

test('fluxo: as linhas indisponíveis não abrem nada com Enter', async () => {
    const m = montarFluxo({ credenciais: null, comAutomacao: false });
    try {
        await m.premir(ENTER);
        for (let i = 0; i < 3; i++) await m.premir(BAIXO);
        await m.premir(ENTER);
        assert.deepEqual(m.abertos, []);
    } finally { m.a.unmount(); }
});

// ---- a app ----

function montar(extra = {}) {
    const chamadas = { escrever: 0, executar: 0, ensaio: 0, gravar: 0 };
    const a = render(h(App, {
        escreverCredenciais: () => { chamadas.escrever++; },
        relerCredenciais: () => CRED_SIM,
        lerAutomacao: automacao,
        executarAutomacao: () => { chamadas.executar++; return { ok: true }; },
        lancarEnsaio: () => { chamadas.ensaio++; return { cancelar() {}, pid: 1 }; },
        gravarTurmas: () => { chamadas.gravar++; return { gravadas: 0, porEscolher: 0 }; },
        ...extra
    }));
    return { a, chamadas, quadro: () => semCor(a.lastFrame()), premir: async t => { a.stdin.write(t); await esperar(); } };
}

test('app: `c` abre as Configurações e o Esc volta ao estado', async () => {
    const m = montar();
    try {
        assert.equal(painelDe(m.quadro(), 'Conta'), null);
        await m.premir('c');
        assert.match(m.quadro(), /Configurações/);
        assert.match(painelDe(m.quadro(), 'Conta').texto, /Utilizador ✓/);
        await m.premir(ESC);
        assert.equal(painelDe(m.quadro(), 'Conta'), null);
        assert.match(m.quadro(), /Alvos/);
    } finally { m.a.unmount(); }
});

test('app: Enter nas credenciais abre o fluxo; o Esc volta às Configurações (um nível) e não escreve nada; outro Esc volta ao estado', async () => {
    const m = montar();
    try {
        await m.premir('c'); await m.premir(ENTER);
        assert.match(m.quadro(), /Credenciais/);
        await m.premir(ESC);
        assert.match(m.quadro(), /Configurações/, 'volta às Configurações, não ao arranque');
        assert.equal(m.chamadas.escrever, 0);
        await m.premir(ESC);
        assert.match(m.quadro(), /Alvos/);
    } finally { m.a.unmount(); }
});

test('app: escrever as credenciais a partir das Configurações volta a elas, relê o estado e só escreve depois dos passos todos', async () => {
    let lidas = 0;
    const pedidos = [];
    const m = montar({ escreverCredenciais: p => pedidos.push(p), relerCredenciais: () => { lidas++; return lidas > 1 ? CRED_SIM : CRED_NAO; } });
    try {
        await m.premir('c');
        assert.match(painelDe(m.quadro(), 'Conta').texto, /Utilizador ✗/);
        await m.premir(ENTER); // passo do utilizador (não havia nada)
        for (const t of 'ana') await m.premir(t);
        await m.premir(ENTER);
        for (const t of 'segredo') await m.premir(t);
        assert.equal(pedidos.length, 0, 'antes do Enter final nada se escreve');
        await m.premir(ENTER);
        assert.equal(pedidos.length, 1);
        await m.premir(ENTER); // «feito»
        assert.match(m.quadro(), /Configurações/);
        assert.match(painelDe(m.quadro(), 'Conta').texto, /Utilizador ✓.*Palavra-passe ✓/, 'o estado foi relido');
        assert.doesNotMatch(m.quadro(), /segredo/);
    } finally { m.a.unmount(); }
});

test('app: Enter na automação abre o ecrã da automação, o Esc volta às Configurações, e nada se instala por abrir ou fechar', async () => {
    const m = montar();
    try {
        await m.premir('c');
        for (let i = 0; i < 4; i++) await m.premir(BAIXO); // R324 (U15a): a Automação é a 5.ª linha
        await m.premir(ENTER);
        assert.match(m.quadro(), /Automação/);
        await m.premir(ESC);
        assert.match(m.quadro(), /Configurações/);
        assert.equal(m.chamadas.executar, 0);
    } finally { m.a.unmount(); }
});

test('app (R182): ao voltar das credenciais ou da automação o cursor fica na linha de onde se saiu, e uma abertura nova com `c` recomeça na primeira', async () => {
    const linhaDoCursor = m => opcaoEscolhida(m.quadro()) ?? '';
    const m = montar();
    try {
        await m.premir('c');
        assert.match(linhaDoCursor(m), /Conta/);
        await m.premir(ENTER); await m.premir(ESC);
        assert.match(m.quadro(), /Configurações/);
        assert.match(linhaDoCursor(m), /Conta/, 'credenciais: a linha de onde se saiu');
        for (let i = 0; i < 4; i++) await m.premir(BAIXO); // R324 (U15a): a Automação é a 5.ª linha
        assert.match(linhaDoCursor(m), /Arranque automático/);
        await m.premir(ENTER);
        assert.match(m.quadro(), /Automação/);
        await m.premir(ESC);
        assert.match(m.quadro(), /Configurações/);
        assert.match(linhaDoCursor(m), /Arranque automático/, 'automação: a linha de onde se saiu, não a primeira');
        await m.premir(ESC);
        assert.match(m.quadro(), /Alvos/);
        await m.premir('c');
        assert.match(linhaDoCursor(m), /Conta/, 'uma abertura nova recomeça na primeira linha');
    } finally { m.a.unmount(); }
});

test('app: o modo e a hora H não se mudam por nenhuma tecla, e nada abre por cima das Configurações (D187, D189)', async () => {
    const m = montar({ lerTurmas: () => ({ erro: null, grupos: [{ indice: 0, uc: 'UC', tipo: null, oferta: ['T1'] }], jaPreenchidas: 0 }) });
    try {
        await m.premir('c');
        await m.premir(BAIXO); // o cursor no modo: as credenciais e a automação abrem com Enter, por isso não se testam aqui
        const antes = m.quadro();
        for (const t of ['?', 'd', '/', 't', 'e', 'a', 's', ' ', 'g', 'y', 'sim', ENTER]) await m.premir(t);
        await m.premir(BAIXO); await m.premir(ENTER); // hora H
        assert.match(m.quadro(), /Configurações/, 'continua nas Configurações');
        assert.match(painelDe(m.quadro(), 'Modo').texto, /simulação/);
        assert.deepEqual(m.chamadas, { escrever: 0, executar: 0, ensaio: 0, gravar: 0 });
        assert.match(painelDe(antes, 'Modo').texto, /simulação/);
    } finally { m.a.unmount(); }
});

test('app: sem leitor das credenciais (o demo) o `c` não faz nada, e não aparece na ajuda nem no rodapé', async () => {
    const a = render(h(App, {}));
    try {
        a.stdin.write('c'); await esperar();
        assert.doesNotMatch(semCor(a.lastFrame()), /Configurações/);
        assert.doesNotMatch(semCor(a.lastFrame()), /c configurações/);
    } finally { a.unmount(); }
    const ajuda = semCor(render(h(EcraAjuda, { modo: 'simulacao', colunas: 100, linhas: 40, teclas: new Set(['?', 'd', '/', 'Ctrl+C']) })).lastFrame());
    assert.doesNotMatch(ajuda, /configurações/);
});

// ---- o rodapé do estado e a ajuda ----

test('estado: o rodapé diz `c configurações` e a saída, também a 80×24, e a ajuda diz a `c`', () => {
    const estado = ESTADOS_DEMO.find(e => !e.janela);
    const vivas = new Set(['?', 'd', '/', 'Ctrl+C', 'e', 't', 'a', 'c']);
    const rodape = (colunas, linhas) => ultimaLinha(render(h(EcraEstado, { estado, vivas, colunas, linhas })).lastFrame());
    assert.match(rodape(120, 34), /c configurações/);
    const curto = rodape(80, 24);
    assert.match(curto, /Ctrl\+C sair/, 'D180: a saída não pode ficar cortada');
    assert.match(curto, /c configurações/);
    const ajuda = semCor(render(h(EcraAjuda, { modo: 'simulacao', colunas: 100, linhas: 40, teclas: vivas })).lastFrame());
    assert.match(ajuda, /c\s+configurações/);
});
