'use strict';
// Beta B3 (decisão 2, R440): o ritmo na abertura. Medido no mock (R440): da abertura à 1.ª UC detetada 0,25 a 1,5 s, e numa corrida
// perderam-se 2 s pela pausa fixa de 1,5 s entre voltas, aplicada mesmo depois de encontrar inscrições abertas.
// Agora: sem pausa depois de uma volta que encontrou algo aberto; 200 ms entre voltas na janela de H-3 s a H+60 s; 1,5 s fora dela.
// As rondas começam 3 s antes de H (o aquecimento acaba aí), para cobrir o erro do relógio.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pausaDaRonda, PAUSA_NA_ABERTURA_MS, JANELA_ANTES_MS, JANELA_DEPOIS_MS, INTERVALO_RONDA_MS } = require('../src/pausaEntreRondas');

test('B3: os valores da janela', () => {
    assert.equal(PAUSA_NA_ABERTURA_MS, 200);
    assert.equal(JANELA_ANTES_MS, 3000);
    assert.equal(JANELA_DEPOIS_MS, 60_000);
    assert.equal(INTERVALO_RONDA_MS, 1500);
});

test('B3: depois de uma volta que encontrou inscrições abertas, não há pausa', () => {
    assert.equal(pausaDaRonda({ restanteMs: 60_000, agoraMs: 5_000_000, alvoMs: 1_000_000, houveAbertas: true }), 0);
});

test('B3: na janela de H-3 s a H+60 s a pausa é curta; fora dela é a de sempre', () => {
    const alvoMs = 1_000_000;
    assert.equal(pausaDaRonda({ restanteMs: 60_000, agoraMs: alvoMs - 3000, alvoMs }), 200);
    assert.equal(pausaDaRonda({ restanteMs: 60_000, agoraMs: alvoMs, alvoMs }), 200);
    assert.equal(pausaDaRonda({ restanteMs: 60_000, agoraMs: alvoMs + 60_000, alvoMs }), 200);
    assert.equal(pausaDaRonda({ restanteMs: 60_000, agoraMs: alvoMs - 3001, alvoMs }), 1500);
    assert.equal(pausaDaRonda({ restanteMs: 60_000, agoraMs: alvoMs + 60_001, alvoMs }), 1500);
});

test('B3: sem hora H conhecida, a pausa é a de sempre; nunca passa do que falta', () => {
    assert.equal(pausaDaRonda({ restanteMs: 60_000, agoraMs: 5, alvoMs: NaN }), 1500);
    assert.equal(pausaDaRonda({ restanteMs: 60_000 }), 1500);
    assert.equal(pausaDaRonda({ restanteMs: 100, agoraMs: 1_000_000, alvoMs: 1_000_000 }), 100);
    assert.equal(pausaDaRonda({ restanteMs: 0, houveAbertas: false }), 0);
});

// O ciclo usa a pausa nova: com a hora H agora, as voltas seguem a 200 ms e não a 1,5 s.
const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-b3-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });
const nucleo = /** @type {any} */ (require('../src/nucleo'));
let voltas = 0;
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async () => true;
nucleo.guardarScreenshot = async () => {};
let estadoDaPagina = 'inscricoes_fechadas';
nucleo.classificarEstadoPagina = async () => { voltas++; return estadoDaPagina; };
const { criarCiclo } = require('../src/cicloDeInscricao');
const { carregarEstado } = require('../src/estado');

test('B3 no ciclo: com a hora H agora, faz muitas mais voltas no mesmo tempo', { timeout: 10000 }, async () => {
    const processar = criarCiclo({ executarInscricao: async () => ({}), fecharResultado: () => {}, fecharSemSucesso: () => {}, alertarUmaVez: async () => {} });
    const correr = async (alvoMs) => {
        voltas = 0;
        await processar({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' }, [{ nome: 'UC A', opcoes: ['TP1'] }],
            { log: () => {}, timeoutEsperaMs: 1600, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), alvoMs, offsetMs: 0 });
        return voltas;
    };
    const semH = await correr(NaN);
    const naJanela = await correr(Date.now());
    // Relativo e com folga (R449: com a máquina carregada, «sem H» chegou a dar 3 voltas em 1,6 s): sem H a pausa é 1,5 s
    // (2 a 3 voltas); na janela é 200 ms (7 a 8). Sem a pausa da janela, as duas dariam o mesmo e isto falha.
    assert.ok(semH <= 3, `sem H: ${semH} voltas`);
    assert.ok(naJanela >= semH + 3, `na janela: ${naJanela} voltas, sem H: ${semH}`);
});

test('B3 no ciclo: depois de uma volta que encontrou inscrições abertas, a seguinte começa logo (mesmo sem hora H)', { timeout: 10000 }, async () => {
    const processar = criarCiclo({ executarInscricao: async (_p, uc) => ({ uc: uc.nome, turma: null, sucesso: false, motivo: 'sem vagas' }), fecharResultado: () => {}, fecharSemSucesso: () => {}, alertarUmaVez: async () => {} });
    estadoDaPagina = 'inscricoes_abertas';
    voltas = 0;
    try {
        await processar({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' }, [{ nome: 'UC A', opcoes: ['TP1'] }],
            { log: () => {}, timeoutEsperaMs: 1600, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), alvoMs: NaN, alertaDoSiteMs: 60_000 });
    } finally {
        estadoDaPagina = 'inscricoes_fechadas';
    }
    assert.ok(voltas >= 5, `abertas: ${voltas} voltas`);
});
