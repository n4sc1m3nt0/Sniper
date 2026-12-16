'use strict';
// Notado na ronda 10: `processarTodasSequencialmente` só estava coberta pelo fumo contra o mock.
// Aqui corre com uma página falsa e a navegação substituída (sem browser, sem site, nada gravado):
// o que se testa é o ciclo (quem sai da lista, o que fica no disco, o que acontece ao abortar).
// Cada ficheiro de teste corre num processo próprio, por isso substituir funções de `nucleo` é seguro.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sequencial-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

/** Os testes substituem funções do núcleo por dublês. */
const nucleo = /** @type {any} */ (require('../src/nucleo'));
/** @type {{ entrar: string[] }} */
const chamadas = { entrar: [] };
let listaPorUC = {};
let estadoPagina = 'inscricoes_abertas';
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async (page, uc) => { chamadas.entrar.push(uc.nome); return true; };
nucleo.classificarEstadoPagina = async () => estadoPagina;
nucleo.guardarScreenshot = async () => {};
nucleo.turmasNaLista = async (page, uc) => listaPorUC[uc.nome] ?? null;

const { processarTodasSequencialmente } = require('../src/inscrever');
const { carregarEstado } = require('../src/estado');

const paginaFalsa = () => ({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' });
const uc = (nome) => ({ nome, opcoes: ['TP1'] });

function preparar(ucs) {
    fs.rmSync(/** @type {string} */ (process.env.ESTADO_PATH), { force: true });
    chamadas.entrar.length = 0;
    listaPorUC = {};
    estadoPagina = 'inscricoes_abertas';
    fs.writeFileSync(/** @type {string} */ (process.env.ESTADO_PATH), JSON.stringify({ versao: 1, atualizadoEm: null, ucs }));
    return carregarEstado();
}
/** @param {any} ucs @param {any} estado @param {any} [sinal] @param {number} [timeoutMs] @param {any} [latencia] */
const correr = (ucs, estado, sinal = null, timeoutMs = 3000, latencia = null) => { // curto: um ciclo que não acaba tem de falhar depressa, não ao fim de minutos
    const logs = [];
    return processarTodasSequencialmente(paginaFalsa(), ucs, { log: m => logs.push(m), timeoutEsperaMs: timeoutMs, credenciais: { utilizador: 'x', password: 'x' }, config: {}, estadoExecucao: estado, sinalAbort: sinal, latencia })
        .then(resultados => ({ resultados, logs }));
};
const noDisco = (nome) => JSON.parse(fs.readFileSync(/** @type {string} */ (process.env.ESTADO_PATH), 'utf8')).ucs[nome];

test('UC já confirmada no estado: não volta a ser tentada (idempotência)', async () => {
    const estado = preparar({ 'UC A': { uc: 'UC A', fase: 'confirmada', sucesso: true, turma: 'TP1' } });
    const { resultados } = await correr([uc('UC A')], estado);
    assert.equal(resultados.length, 1);
    assert.equal(resultados[0].retomada, true);
    assert.deepEqual(chamadas.entrar, [], 'nem sequer entrou na página da UC');
});

test('UC «incerta» cuja turma aparece na lista: fica confirmada, sai da lista e não grava', async () => {
    const estado = preparar({ 'UC A': { uc: 'UC A', fase: 'incerta', tentativa: ['TP1'], motivo: 'x' } });
    listaPorUC['UC A'] = 'TP1';
    const { resultados, logs } = await correr([uc('UC A')], estado);
    assert.equal(resultados.length, 1);
    assert.equal(resultados[0].sucesso, true);
    assert.equal(noDisco('UC A').fase, 'confirmada');
    assert.doesNotMatch(logs.join('\n'), /ERRO/, 'não devia ter tentado mexer na página (a página falsa não tem nada)');
});

test('3 gravações sem confirmação: o ciclo desiste da UC e deixa-a registada para o dono ver', async () => {
    const estado = preparar({ 'UC A': { uc: 'UC A', fase: 'pendente', gravacoesSemConfirmacao: 3 } });
    const { resultados } = await correr([uc('UC A')], estado);
    assert.equal(resultados.length, 1);
    assert.equal(resultados[0].desistir, true);
    assert.equal(resultados[0].sucesso, false);
    assert.equal(noDisco('UC A').fase, 'falhada');
    assert.equal(chamadas.entrar.length, 1, 'desistiu: não voltou a tentar nas rondas seguintes');
});

test('uma UC que desiste não impede as outras de ficarem confirmadas', async () => {
    const estado = preparar({
        'UC A': { uc: 'UC A', fase: 'pendente', gravacoesSemConfirmacao: 3 },
        'UC B': { uc: 'UC B', fase: 'incerta', tentativa: ['TP1'], motivo: 'x' },
    });
    listaPorUC['UC B'] = 'TP1';
    const { resultados } = await correr([uc('UC A'), uc('UC B')], estado);
    assert.deepEqual(resultados.map(r => [r.uc, r.sucesso]).sort(), [['UC A', false], ['UC B', true]]);
});

test('abortar (Ctrl+C): as pendentes saem com o motivo do sinal e nada é tentado', async () => {
    const estado = preparar({});
    const { resultados } = await correr([uc('UC A')], estado, /** @type {any} */ ({ aborted: true, reason: 'SIGINT' }));
    assert.equal(resultados.length, 1);
    assert.match(resultados[0].motivo, /interrompido por SIGINT/);
    assert.deepEqual(chamadas.entrar, []);
    assert.equal(noDisco('UC A').fase, 'falhada');
});

test('abortar com uma UC «incerta»: continua «incerta» (nunca vira «falhada» e pode regravar às cegas)', async () => {
    const estado = preparar({ 'UC A': { uc: 'UC A', fase: 'incerta', tentativa: ['TP1'], motivo: 'x' } });
    await correr([uc('UC A')], estado, /** @type {any} */ ({ aborted: true, reason: 'SIGTERM' }));
    assert.equal(noDisco('UC A').fase, 'incerta');
    assert.deepEqual(noDisco('UC A').tentativa, ['TP1'], 'a tentativa registada não se perde');
});

test('tempo esgotado com as inscrições fechadas: falha com o motivo da última ronda', async () => {
    const estado = preparar({});
    estadoPagina = 'inscricoes_fechadas';
    nucleo.classificarEstadoPagina = async () => { await new Promise(r => setTimeout(r, 80)); return estadoPagina; };
    const { resultados } = await correr([uc('UC A')], estado, null, 40);
    assert.equal(resultados.length, 1);
    assert.equal(resultados[0].sucesso, false);
    assert.match(resultados[0].motivo, /inscrições ainda fechadas|tempo limite/);
    assert.equal(noDisco('UC A').fase, 'falhada');
});

test('marca deteção de abertura e UC atual para medir o primeiro POST de gravação', async () => {
    const estado = preparar({});
    listaPorUC['UC A'] = 'TP1'; // ronda 25: com a lista ilegível a UC já não desiste à 1.ª ronda; aqui a lista mostra a UC inscrita e a ronda acaba
    const eventos = [];
    await correr([uc('UC A')], estado, null, 3000, {
        definirUC: nome => eventos.push(`uc:${nome}`),
        marcarAberta: nome => eventos.push(`aberta:${nome}`)
    });
    assert.deepEqual(eventos, ['uc:UC A', 'aberta:UC A']);
});

test('R364: com as inscrições fechadas o ciclo acaba perto do limite global, não 1500 ms depois dele', async () => {
    // R494: em vez de medir o tempo total (que numa máquina carregada, como o CI do GitHub, chegou a 1067 ms para o certo e a margem era
    // 1000 ms), regista as pausas que o ciclo pede: nenhuma pode passar do limite global de 300 ms (o defeito pedia os 1500 ms inteiros).
    const estado = preparar({});
    estadoPagina = 'inscricoes_fechadas';
    /** @type {number[]} */
    const pausas = [];
    const original = global.setTimeout;
    global.setTimeout = /** @type {any} */ (Object.assign((/** @type {(...a: any[]) => void} */ fn, /** @type {number} */ ms, /** @type {any[]} */ ...resto) => {
        pausas.push(Number(ms) || 0);
        return original(fn, ms, ...resto);
    }, original));
    const inicio = Date.now();
    let resultados;
    try {
        ({ resultados } = await correr([uc('UC A')], estado, null, 300));
    } finally {
        global.setTimeout = original;
    }
    const gasto = Date.now() - inicio;
    assert.equal(resultados[0].sucesso, false);
    assert.ok(pausas.length > 0, 'o ciclo pausou pelo menos uma vez');
    assert.ok(Math.max(...pausas) <= 300, `pediu uma pausa de ${Math.max(...pausas)} ms para um limite de 300 ms (a pausa passava o limite)`);
    assert.ok(gasto < 5000, `demorou ${gasto} ms`); // só para um ciclo que não acaba não ficar pendurado
});
