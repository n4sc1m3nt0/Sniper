import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { readFileSync } from 'node:fs';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { EcraAutomacao } = await import('../src/ecra-automacao.js');
const { AppEstado } = await import('../src/app-estado.js');
const { planoDeInstalacao, lerAutomacao } = await import('../src/automacao.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
const ESC = '\u001B';
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const AGORA = new Date(2027, 0, 1);

const dadosDe = (estado = { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, extra = {}) => ({
    plano: planoDeInstalacao({ plataforma: 'darwin', alvo: ALVO, agora: AGORA }), estado, alvo: ALVO, ...extra
});

function ecra({ dados = dadosDe(), acao, modo = 'simulacao', colunas = 100, linhas = 30 } = {}) {
    const chamadas = [];
    const f = acao ?? (qual => { chamadas.push(qual); return { ok: true, despertar: '02/15/27 09:30:00', aviso: null }; });
    const a = render(h(EcraAutomacao, { colunas, linhas, modo, versao: '2.0.155', ler: () => dados, acao: qual => { if (!acao) return f(qual); chamadas.push(qual); return acao(qual); } }));
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, chamadas, escrever, quadro: () => semCor(a.lastFrame() ?? '') };
}

test('plano: diz o que vai mudar no computador, a hora H e o despertar, e pede «sim»', () => {
    const { a, quadro } = ecra();
    try {
        const q = quadro();
        assert.match(q, /Automação/);
        assert.match(q, /LaunchAgents/);
        assert.match(q, /2027-02-15 11:00:00/);
        assert.match(q, /02\/15\/27 09:30:00/);
        assert.match(q, /palavra-passe do administrador/);
        assert.match(q, /Escreve sim/);
        assert.doesNotMatch(q, /remover/i, 'nada instalado, nada para remover');
    } finally { a.unmount(); }
});

test('plano: em simulação diz que o agendador não grava; em gravação real avisa que vai gravar a sério', () => {
    const s = ecra({ modo: 'simulacao' });
    const g = ecra({ modo: 'gravacao' });
    try {
        assert.match(s.quadro(), /simulação/i);
        assert.match(s.quadro(), /não grava/i);
        assert.match(g.quadro(), /grava[çc][ãa]o real/i);
        assert.match(g.quadro(), /a sério/i);
    } finally { s.a.unmount(); g.a.unmount(); }
});

test('sem «sim» escrito nada corre; com «sim» e Enter corre uma só vez a instalação', async () => {
    const { a, chamadas, escrever } = ecra();
    try {
        await escrever('\r');
        await escrever('talvez'); await escrever('\r');
        assert.deepEqual(chamadas, []);
        for (let i = 0; i < 6; i++) await escrever('\u007F'); // apaga
        await escrever('sim'); await escrever('\r'); await espera(250);
        await escrever('sim'); await escrever('\r');
        assert.deepEqual(chamadas, ['instalar']);
    } finally { a.unmount(); }
});

test('fim com sucesso: mostra os passos feitos e o que fica agendado', async () => {
    const { a, escrever, quadro } = ecra();
    try {
        await escrever('sim'); await escrever('\r'); await espera(250);
        const q = quadro();
        assert.match(q, /Pronto/);
        assert.match(q, /02\/15\/27 09:30:00/);
        assert.match(q, /ligado à corrente|corrente/i);
    } finally { a.unmount(); }
});

test('fim com falha só do despertar: o agente ficou instalado e diz-se', async () => {
    const { a, escrever, quadro } = ecra({ acao: () => ({ ok: false, passo: 'despertar', motivo: 'User canceled. (-128)', agenteInstalado: true }) });
    try {
        await escrever('sim'); await escrever('\r'); await espera(250);
        const q = quadro();
        assert.match(q, /agente ficou instalado/i);
        assert.match(q, /despertar/i);
        assert.match(q, /tenta outra vez/i);
    } finally { a.unmount(); }
});

test('fim com falha noutro passo: nomeia o passo e limpa o motivo de escapes', async () => {
    const { a, escrever, quadro } = ecra({ acao: () => ({ ok: false, passo: 'carregar', motivo: 'Bootstrap failed: 5\u001B[2J\u0007 Input/output error' }) });
    try {
        await escrever('sim'); await escrever('\r'); await espera(250);
        const q = quadro();
        assert.match(q, /Não consegui carregar o agente/);
        assert.match(q, /Input\/output error/);
        const bruto = a.lastFrame() ?? ''; // sem o semCor: o que o terminal receberia
        assert.ok(!bruto.includes('\u001B[2J'), 'o escape do motivo não chega ao terminal');
        assert.ok(!bruto.includes('\u0007'), 'a campainha do motivo não chega ao terminal');
    } finally { a.unmount(); }
});

test('uma exceção da ação não deita a interface abaixo', async () => {
    const { a, escrever, quadro } = ecra({ acao: () => { throw new Error('rebentou'); } });
    try {
        await escrever('sim'); await escrever('\r'); await espera(250);
        assert.match(quadro(), /Não consegui/);
    } finally { a.unmount(); }
});

test('com a automação instalada: mostra o estado e aceita «remover» (e só então)', async () => {
    const instalada = { agenteInstalado: true, agenteCarregado: true, despertarAgendado: true };
    const { a, chamadas, escrever, quadro } = ecra({ dados: dadosDe(instalada) });
    try {
        assert.match(quadro(), /remover/i);
        await escrever('remover'); await escrever('\r'); await espera(250);
        assert.deepEqual(chamadas, ['remover']);
        assert.match(quadro(), /removida|removi/i);
    } finally { a.unmount(); }
});

test('sem nada instalado, escrever «remover» não corre nada', async () => {
    const { a, chamadas, escrever } = ecra();
    try {
        await escrever('remover'); await escrever('\r'); await espera(250);
        assert.deepEqual(chamadas, []);
    } finally { a.unmount(); }
});

test('fora do macOS: explica e não oferece nada para escrever', async () => {
    const dados = { plano: planoDeInstalacao({ plataforma: 'linux', alvo: ALVO }), estado: null, alvo: ALVO };
    const { a, chamadas, escrever, quadro } = ecra({ dados });
    try {
        assert.match(quadro(), /só existe no macOS/);
        assert.doesNotMatch(quadro(), /Escreve sim/);
        await escrever('sim'); await escrever('\r');
        assert.deepEqual(chamadas, []);
    } finally { a.unmount(); }
});

test('sem alvo legível: avisa que o despertar não fica agendado', () => {
    const dados = { plano: planoDeInstalacao({ plataforma: 'darwin', alvo: null, agora: AGORA }), estado: { agenteInstalado: false, agenteCarregado: false, despertarAgendado: false }, alvo: null };
    const { a, quadro } = ecra({ dados });
    try {
        assert.match(quadro(), /Não consegui ler o dia e a hora/);
        assert.doesNotMatch(quadro(), /Agendar o despertar/);
    } finally { a.unmount(); }
});

test('cabe em 80×24 sem perder a linha do «sim»', () => {
    const { a, quadro } = ecra({ colunas: 80, linhas: 24 });
    try { assert.match(quadro(), /Escreve sim/); } finally { a.unmount(); }
});

test('lerAutomacao: junta o plano, o estado e o alvo; fora do macOS não consulta o sistema', () => {
    const chamadas = [];
    const executar = (cmd, args) => { chamadas.push(cmd); return ''; };
    const linux = lerAutomacao({ plataforma: 'linux', alvo: ALVO, agora: AGORA, executar, pastaAgentes: '/nao-existe', uid: 1 });
    assert.equal(linux.plano.ok, false);
    assert.equal(linux.estado, null);
    assert.deepEqual(chamadas, []);
    const mac = lerAutomacao({ plataforma: 'darwin', alvo: ALVO, agora: AGORA, executar, pastaAgentes: '/nao-existe', uid: 501 });
    assert.equal(mac.plano.ok, true);
    assert.deepEqual(mac.alvo, ALVO);
    assert.equal(mac.estado.agenteInstalado, false);
});

// ---------- ligação ao ecrã de estado ----------

const dadosEstado = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-29T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };
function app(extra = {}) {
    const a = render(h(AppEstado, { ler: () => dadosEstado, modo: 'simulacao', versao: '2.0.155', intervaloMs: 1000, ...extra }));
    const escrever = async t => { a.stdin.write(t); await espera(50); };
    return { a, escrever, quadro: () => semCor(a.lastFrame() ?? '') };
}

test('ligação: «a» abre o ecrã de automação, Esc volta, e o rodapé anuncia a tecla só quando a automação está ligada', async () => {
    const lerAutomacaoFalso = () => dadosDe();
    const com = app({ lerAutomacao: lerAutomacaoFalso, executarAutomacao: () => ({ ok: true }) });
    const sem = app();
    try {
        assert.match(com.quadro(), /a automação/);
        assert.doesNotMatch(sem.quadro(), /a automação/);
        await sem.escrever('a');
        assert.doesNotMatch(sem.quadro(), /Escreve sim/);
        assert.doesNotMatch(sem.quadro(), /Automação/, 'sem a automação ligada a tecla não abre ecrã nenhum');
        await com.escrever('a');
        assert.match(com.quadro(), /Escreve sim/);
        await com.escrever(ESC); await espera(80);
        assert.doesNotMatch(com.quadro(), /Escreve sim/);
    } finally { com.a.unmount(); sem.a.unmount(); }
});

test('ligação: a letra «a» escrita dentro do ecrã de automação não volta a abri-lo nem fecha nada', async () => {
    const { a, escrever, quadro } = app({ lerAutomacao: () => dadosDe(), executarAutomacao: () => ({ ok: true }) });
    try {
        await escrever('a'); // abre o ecrã (esta tecla é do estado)
        await escrever('a'); await escrever('a'); // estas são do campo
        assert.match(quadro(), /Escreve sim/);
        assert.match(quadro(), /: aa▏/);
    } finally { a.unmount(); }
});

test('contrato: o documento da automação diz que o ecrã faz o que ele manda copiar', () => {
    const doc = readFileSync(new URL('../../docs/AUTOMACAO-MACOS.md', import.meta.url), 'utf8');
    assert.match(doc, /npm run cli/);
    assert.match(doc, /tecla `a`/);
});
