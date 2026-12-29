import { test } from 'node:test';
import assert from 'node:assert/strict';
import { painelDe } from './ajudas/paineis.js';
const semCores = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, '');
import { EventEmitter } from 'node:events';
import { createElement as h } from 'react';

// Beta, decisão 22 da R440 (U6): fora do macOS as Configurações diziam «Automação · indisponível» e «Não há agente neste sistema» (jargão), e só no fim do iA
// aparecia «corre npm run agendar bem antes da hora H». Agora a linha diz «como vai correr no dia D» e o Enter abre um guia: o comando, a janela em que o
// arrancar (pelo próximo alvo), a corrente e a suspensão. R466 corrige a R464: o agendador só corre no macOS (`src/hostGuard.js` recusa os outros com NO-GO),
// por isso o guia manda arrancar a inscrição à mão (`npm run inscrever-agora`, que espera pela abertura até 20 minutos), diz que sem o agendador não há os
// pontos de controlo e já não diz se «o agendador está a correr» (o `inscrever-agora` não escreve o estado que a CLI lê, e diria «não» com ele a correr). Só leitura:
// não instala nada nem lança nada. A automação para Linux e Windows fica para depois do site (`docs/PLANO-VARIOS-SISTEMAS.md`).
process.env.FORCE_COLOR = '0';
const { render, cleanup } = await import('ink-testing-library');
const { planoDoDiaD, EcraDiaD } = await import('../src/ecra-dia-d.js');
const { App } = await import('../src/app.js');
const { executar } = await import('../src/entrada.js');

const lido = q => q.replace(/\s+/gu, ' ');
const esperar = (ms = 50) => new Promise(r => setTimeout(r, ms));
const AGORA = new Date(2027, 1, 1, 12, 0, 0);
const ALVO = { dia: '2027-02-15', hora: '11:00:00' };
const texto = plano => plano.passos.join('\n');

test('o plano (R466): o comando que corre fora do macOS, a janela para o arrancar (entre 15 e 5 minutos antes) e a abertura', () => {
    const p = planoDoDiaD({ alvos: [ALVO], agora: AGORA, plataforma: 'linux' });
    assert.equal(p.passou, false);
    assert.deepEqual(p.proximo, ALVO);
    const t = texto(p);
    assert.match(t, /npm run inscrever-agora/u);
    assert.doesNotMatch(t, /npm run agendar/u, 'o agendador recusa fora do macOS (hostGuard)');
    assert.match(t, /entre as 10:45 e as 10:55 de 15\/02/u);
    assert.match(t, /pontos de controlo/u);
    assert.match(t, /ensaio/u);
    assert.match(t, /às 11:00/u);
    assert.match(t, /terminal/u);
    assert.doesNotMatch(t, /\.env|config\.json|launchd|agente|plist/u);
});

test('o plano: a corrente e a suspensão, com o sítio certo em Linux e em Windows', () => {
    assert.match(texto(planoDoDiaD({ alvos: [ALVO], agora: AGORA, plataforma: 'linux' })), /corrente/u);
    assert.match(texto(planoDoDiaD({ alvos: [ALVO], agora: AGORA, plataforma: 'linux' })), /suspens/u);
    assert.match(texto(planoDoDiaD({ alvos: [ALVO], agora: AGORA, plataforma: 'win32' })), /Energia/u);
    assert.doesNotMatch(texto(planoDoDiaD({ alvos: [ALVO], agora: AGORA, plataforma: 'linux' })), /Energia/u);
});

test('o plano: o próximo alvo é o primeiro que ainda não passou; à meia-noite e meia o «até» é na véspera', () => {
    const passado = { dia: '2027-01-20', hora: '09:00:00' };
    assert.deepEqual(planoDoDiaD({ alvos: [passado, ALVO], agora: AGORA }).proximo, ALVO);
    assert.deepEqual(planoDoDiaD({ alvos: [{ dia: '2027-03-01', hora: '09:00:00' }, ALVO], agora: AGORA }).proximo, ALVO, 'fora de ordem, o mais cedo');
    const cedo = planoDoDiaD({ alvos: [{ dia: '2027-02-15', hora: '00:30:00' }], agora: AGORA });
    assert.match(texto(cedo), /entre as 00:15 e as 00:25 de 15\/02/u);
    assert.match(texto(planoDoDiaD({ alvos: [{ dia: '2027-02-15', hora: '00:10:00' }], agora: AGORA })), /entre as 23:55 de 14\/02 e as 00:05 de 15\/02/u, 'a janela passa a meia-noite');
});

test('o plano: sem alvos diz «uns 10 minutos antes da abertura» sem hora; com todos passados diz que já passou', () => {
    const sem = planoDoDiaD({ alvos: [], agora: AGORA });
    assert.equal(sem.proximo, null);
    assert.match(texto(sem), /uns 10 minutos antes da abertura/u);
    assert.doesNotMatch(texto(sem), /entre as \d/u);
    const passou = planoDoDiaD({ alvos: [{ dia: '2027-01-20', hora: '09:00:00' }], agora: AGORA });
    assert.equal(passou.passou, true);
    assert.match(texto(passou), /já passou/u);
});

test('R466: o guia nunca diz se o bot está a correr (o inscrever-agora não escreve o estado que a CLI lê)', () => {
    for (const botACorrer of [true, false, undefined]) {
        const p = /** @type {any} */ (planoDoDiaD)({ alvos: [ALVO], agora: AGORA, botACorrer });
        assert.equal(p.verificacao, undefined);
        assert.doesNotMatch(texto(p), /está a correr/u);
    }
});

for (const [colunas, linhas] of [[80, 24], [100, 30], [120, 34]]) {
    test(`o ecrã a ${colunas}×${linhas}: o título e os passos inteiros, em ${linhas} linhas`, () => {
        const plano = planoDoDiaD({ alvos: [ALVO], agora: AGORA, plataforma: 'linux' });
        const q = render(h(EcraDiaD, { modo: 'simulacao', hora: '12:00', colunas, linhas, plano })).lastFrame();
        assert.equal(q.split('\n').length, linhas);
        assert.match(q, /Como vai correr no dia D/u);
        for (const p of plano.passos) assert.ok(lido(q).includes(lido(p).slice(-25)), `falta o fim de «${p}»\n${q}`);
        assert.match(q, /Esc volta/u);
    });
}

const PROPS = { semMovimento: true, escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), agora: () => AGORA };

test('na App, sem o agente: o painel oferece o guia do dia D, o Enter abre o guia e o Esc volta às Configurações', async () => {
    const a = render(h(App, { ...PROPS, lerDiaD: () => ({ alvos: [ALVO] }), plataforma: 'linux' }));
    try {
        await esperar();
        a.stdin.write('c'); await esperar();
        assert.match(painelDe(semCores(a.lastFrame()), 'Arranque automático').texto, /num terminal aberto Guia do dia D ver/u);
        assert.doesNotMatch(lido(a.lastFrame()), /Não há agente/u);
        for (let i = 0; i < 4; i += 1) { a.stdin.write('\u001B[B'); await esperar(); }
        a.stdin.write('\r'); await esperar();
        assert.match(a.lastFrame(), /Como vai correr no dia D/u);
        assert.match(lido(a.lastFrame()), /entre as 10:45 e as 10:55 de 15\/02/u);
        a.stdin.write('\u001B'); await esperar();
        assert.match(a.lastFrame(), /Configurações/u);
    } finally { a.unmount(); cleanup(); }
});

test('na App, sem o agente nem o guia (o --demo): continua «indisponível»', async () => {
    const a = render(h(App, PROPS));
    try {
        await esperar();
        a.stdin.write('c'); await esperar();
        assert.match(painelDe(semCores(a.lastFrame()), 'Arranque automático').texto, /indisponível/u);
    } finally { a.unmount(); cleanup(); }
});

const tty = () => Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 30, write: () => true, setRawMode() {}, resume() {}, pause() {}, setEncoding() {}, ref() {}, unref() {} });
async function propsDaEntrada(plano) {
    let props = null;
    await executar({
        argv: [], env: { TERM: 'xterm-256color' }, stdin: tty(), stdout: tty(), stderr: tty(), sinais: new EventEmitter(),
        lerDados: () => ({ erro: null, resumo: { total: 0, itens: [], incertas: [] }, registo: [] }), lerModo: () => null,
        lerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }), lerTemTurmas: () => true,
        lerAutomacao: () => ({ plano, estado: null, alvo: ALVO, alvos: [ALVO] }),
        renderizar: () => ({ waitUntilExit: async () => {}, unmount() {} }), criarElementoDaApp: p => { props = p; return null; }, agora: () => AGORA
    });
    return props;
}

test('a entrada: fora do macOS passa o guia (com os alvos) e não a automação; no macOS, o contrário', async () => {
    const fora = await propsDaEntrada({ ok: false, motivo: 'só no macOS' });
    assert.equal(typeof fora.lerDiaD, 'function');
    assert.deepEqual(fora.lerDiaD().alvos, [ALVO]);
    assert.equal(fora.executarAutomacao, undefined);
    const mac = await propsDaEntrada({ ok: true });
    assert.equal(mac.lerDiaD, undefined);
    assert.equal(typeof mac.executarAutomacao, 'function');
});
