'use strict';
// C4 (decisão 11 da R440): quando o bot pode falhar ou já falhou, o push diz o que fazer à mão: cada UC com as turmas por ordem
// (`planoManual`, da B2). Vai no push de T-2 (mesmo verde: é o último antes da hora), em qualquer ponto que falhe, no aviso de que faltam
// condições à partida, no «confirma à mão» de uma UC (só essa UC) e quando o agendador desiste depois das tentativas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-c4-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const { avisarPonto } = require('../src/pontosControlo');

const UCS = [{ nome: 'Análise Matemática I', opcoes: ['TP2', 'TP1'] }, { nome: 'Tecnologias', perfis: { PL: ['PL9', 'PL7'], TP: ['TP1'] } }];

/** @param {string} ponto @param {boolean} ok @param {any[]} [ucs] */
async function pushDe(ponto, ok, ucs) {
    /** @type {string[]} */
    const enviados = [];
    await avisarPonto(ponto, { ok, falhas: ok ? [] : ['rede'] }, { config: {}, notificar: async (_c, titulo, corpo) => { enviados.push(`${titulo}\n${corpo}`); return true; }, modo: { simular: true }, ...(ucs ? { ucs } : {}) });
    return enviados[0];
}

test('C4: o push de T-2, mesmo verde, leva o plano manual', async () => {
    const texto = await pushDe('T-2', true, UCS);
    assert.match(texto, /VERDE/);
    assert.match(texto, /à mão/);
    assert.match(texto, /Análise Matemática I: TP2 › TP1/);
    assert.match(texto, /Tecnologias: PL: PL9 › PL7; TP: TP1/);
});

test('C4: um ponto vermelho (T-60 ou T-10) leva o plano; um verde antes de T-2 não', async () => {
    assert.match(await pushDe('T-60', false, UCS), /Análise Matemática I: TP2 › TP1/);
    assert.match(await pushDe('T-10', false, UCS), /Análise Matemática I: TP2 › TP1/);
    assert.doesNotMatch(await pushDe('T-60', true, UCS), /TP2 › TP1/);
    assert.doesNotMatch(await pushDe('T-10', true, UCS), /TP2 › TP1/);
});

test('C4: sem UCs, o aviso não promete um plano que não tem', async () => {
    assert.equal((await pushDe('T-2', true)).split('\n')[1], 'Está tudo bem.');
    assert.doesNotMatch(await pushDe('T-2', false), /por esta ordem/);
});

// ---------- o «confirma à mão» de uma UC, no ciclo ----------

const nucleo = /** @type {any} */ (require('../src/nucleo'));
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async () => true;
nucleo.guardarScreenshot = async () => {};
nucleo.classificarEstadoPagina = async () => 'inscricoes_abertas'; // o ciclo guarda as funções do nucleo ao carregar
const { criarCiclo } = require('../src/cicloDeInscricao');
const { carregarEstado } = require('../src/estado');

test('C4: o «confirma à mão» de uma UC leva o motivo e o plano só dessa UC', { timeout: 10000 }, async () => {
    /** @type {{ titulo: string, corpo: string }[]} */
    const alertas = [];
    const processar = criarCiclo({
        executarInscricao: async (/** @type {any} */ _p, /** @type {any} */ uc) => (uc.nome === UCS[0].nome
            ? { uc: uc.nome, turma: null, sucesso: false, desistir: true, motivo: 'gravei 2 vezes sem confirmar' }
            : { uc: uc.nome, turma: null, sucesso: false, motivo: 'sem vagas' }),
        fecharResultado: () => {}, fecharSemSucesso: () => {},
        alertarUmaVez: async (/** @type {string} */ _chave, /** @type {string} */ titulo, /** @type {string} */ corpo) => { alertas.push({ titulo, corpo }); }
    });
    await processar({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' }, UCS, // a 2.ª continua pendente: não entra no plano
        { log: () => {}, timeoutEsperaMs: 2000, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado() });
    assert.equal(alertas.length, 1);
    assert.match(alertas[0].titulo, /confirma à mão — Análise Matemática I/);
    assert.match(alertas[0].corpo, /gravei 2 vezes sem confirmar/);
    assert.match(alertas[0].corpo, /Análise Matemática I: TP2 › TP1/);
    assert.doesNotMatch(alertas[0].corpo, /Tecnologias/);
});
