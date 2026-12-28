'use strict';
// R547 (D473): uma gravação que deu erro do servidor (5xx) ou ficou sem resposta, e que a lista mostra que não ficou, não conta para o limite de 3 (D21).
// Passa a esperar cada vez mais antes de se repetir. O limite fica para quando o servidor respondeu bem e a lista não confirma. Só dublês.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r547-falhas-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
fs.writeFileSync('config.json', JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00', notificacao: { ativa: false, ntfyTopic: 'x' }, unidadesCurriculares: [{ nome: 'UC A', opcoes: ['TP1'] }] }));
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
const site = { lista: /** @type {string | null} */ (''), status: /** @type {number | null} */ (200), idasALista: 0 };
nucleo.garantirNaListaDeInscricoes = async () => { site.idasALista++; };
nucleo.irDeNovoParaALista = async () => { site.idasALista++; };
nucleo.turmasNaLista = async () => site.lista;
nucleo.entrarNaPaginaDaUC = async () => true;
nucleo.guardarScreenshot = async () => {};
nucleo.capturarErroDaPagina = async () => ({ status: site.status, mensagens: [], categoria: undefined });
const evidencia = /** @type {any} */ (require('../src/evidencia'));
evidencia.criarEvidenciaGravacao = () => null;
/** @type {string[]} */
const pushes = [];
const notificacoes = /** @type {any} */ (require('../src/notificacoes'));
notificacoes.enviarPush = async (/** @type {any} */ _c, /** @type {string} */ titulo) => { pushes.push(titulo); return true; };

const { criarRotaPorOpcoes } = require('../src/inscricaoPorOpcoes');
const { criarRotaPorPerfis } = require('../src/inscricaoPorPerfis');
const { registarFase, carregarEstado } = require('../src/estado');
const { criarExecutar, fecharResultado } = require('../src/inscrever');
const { esperaDaRecusada } = require('../src/falhasDoServidor');

const UMA = { nome: 'UC A', opcoes: ['TP1'] };
const DUAS = { nome: 'UC A', perfis: { TP: ['TP1'], PL: ['PL1'] } };
const pagina = () => /** @type {any} */ ({ url: () => 'https://exemplo.invalid/nonio/uc.do', on() {} });
const novoCiclo = (/** @type {any} */ ucs = {}) => /** @type {any} */ ({ estado: { versao: 1, atualizadoEm: null, ucs }, persistir: false });

/** As voltas de uma UC como o ciclo as faz. `cair`: a página morre logo a seguir ao clique. @param {any} [opcoes] */
function montar({ cair = false } = {}) {
    let cliques = 0;
    const deps = /** @type {any} */ ({
        dryRun: false, MAX_GRAVACOES_SEM_CONFIRMACAO: 3, MOTIVO_GRAVACOES: (/** @type {number} */ n) => `gravei ${n} vezes`,
        gravacoesSemConfirmacao: (/** @type {any} */ c, /** @type {string} */ nome) => c.estado.ucs[nome]?.gravacoesSemConfirmacao || 0,
        registar: (/** @type {any} */ c, /** @type {string} */ nome, /** @type {any} */ fase, /** @type {any} */ dados) => registarFase(c.estado, nome, fase, dados, { persistir: false }),
        herdar: () => ({}), reentrarNaUC: async () => true, saltarPorConflito: async () => false, selecionarTurma: async () => true,
        clicarConfirmar: async (/** @type {any} */ _p, /** @type {any} */ _l, /** @type {any} */ antes) => { await antes(); cliques++; if (cair) throw new Error('Target closed'); return true; },
        confirmarSucesso: async () => false, categoriaDaResposta: () => undefined, registarRecusaDoServidor: () => {}, alertarUmaVez: async () => {}
    });
    const executar = criarExecutar({ porOpcoes: criarRotaPorOpcoes(deps), porPerfis: criarRotaPorPerfis(deps) });
    const volta = async (/** @type {any} */ uc, /** @type {any} */ ciclo) => {
        const r = await executar(pagina(), uc, () => {}, {}, ciclo).catch(erro => ({ caiu: erro.message }));
        if (!r.caiu) fecharResultado(ciclo, r);
        return r;
    };
    return { volta, cliques: () => cliques };
}

test('a espera cresce: nada nas duas primeiras, depois 20 s, 40 s, 80 s, até 2 minutos', () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6, 20].map(esperaDaRecusada), [0, 0, 20_000, 40_000, 80_000, 120_000, 120_000]);
});

for (const [nome, uc] of /** @type {[string, any][]} */ ([['uma turma', UMA], ['uma turma por tipo', DUAS]])) {
    test(`erro 503 ao gravar (${nome}): não desiste à terceira, espera antes de repetir, e com a lista lida outra vez`, async t => {
        t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
        Object.assign(site, { lista: '', status: 503 });
        const { volta, cliques } = montar();
        const ciclo = novoCiclo();
        for (let i = 1; i <= 3; i++) {
            const r = await volta(uc, ciclo);
            assert.equal(r.fase, 'incerta');
            assert.ok(!r.desistir, `volta ${i}`);
        }
        assert.equal(cliques(), 3);
        const espera = await volta(uc, ciclo);
        assert.equal(cliques(), 3, 'a 4.ª ainda não se grava');
        assert.equal(espera.fase, 'pendente');
        assert.match(espera.motivo, /3 vezes.*a esperar/);
        assert.equal(ciclo.estado.ucs['UC A'].gravacoesSemConfirmacao, 0, 'nenhuma conta para o limite');
        t.mock.timers.tick(19_000);
        await volta(uc, ciclo);
        assert.equal(cliques(), 3);
        t.mock.timers.tick(1001);
        // entretanto o servidor tratou o pedido antigo: a lista já mostra a turma e não se grava por cima
        site.lista = uc.perfis ? 'TP1 PL1' : 'TP1';
        const idas = site.idasALista;
        const r = await volta(uc, ciclo);
        assert.equal(cliques(), 3);
        assert.ok(site.idasALista > idas, 'leu a lista antes de repetir');
        assert.equal(r.sucesso, true);
    });
}

test('erro 503: passada a espera e com a lista ainda vazia, grava outra vez, e a espera seguinte é maior', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    Object.assign(site, { lista: '', status: 503 });
    const { volta, cliques } = montar();
    const ciclo = novoCiclo();
    for (let i = 0; i < 4; i++) await volta(UMA, ciclo);
    t.mock.timers.tick(20_001);
    await volta(UMA, ciclo);
    assert.equal(cliques(), 4);
    await volta(UMA, ciclo);
    t.mock.timers.tick(20_001);
    await volta(UMA, ciclo);
    assert.equal(cliques(), 4, 'agora são 40 s');
    t.mock.timers.tick(20_001);
    await volta(UMA, ciclo);
    assert.equal(cliques(), 5);
});

test('o servidor respondeu bem e a lista não confirma: ao fim de 3 desiste, como sempre (D21)', async () => {
    Object.assign(site, { lista: '', status: 200 });
    for (const uc of [UMA, DUAS]) {
        const { volta, cliques } = montar();
        const ciclo = novoCiclo();
        const voltas = [];
        for (let i = 0; i < 3; i++) voltas.push(Boolean((await volta(uc, ciclo)).desistir));
        assert.deepEqual(voltas, [false, false, true]);
        assert.equal(cliques(), 3);
    }
});

test('as duas coisas misturadas: só contam as que o servidor aceitou', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    site.lista = '';
    const { volta } = montar();
    const ciclo = novoCiclo();
    const voltas = [];
    for (const status of [200, 503, 200, 503, 200]) { site.status = status; voltas.push(Boolean((await volta(UMA, ciclo)).desistir)); }
    assert.deepEqual(voltas, [false, false, false, false, true], 'a 3.ª que o servidor aceitou é a 5.ª no total');
});

test('gravação sem resposta (a página morreu): também não conta; mas uma que já tinha resposta boa conta', async t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 });
    Object.assign(site, { lista: '', status: 200 });
    const andar = async (/** @type {Promise<any>} */ p) => { let fim = false; p.finally(() => { fim = true; }); while (!fim) { await new Promise(r => setImmediate(r)); t.mock.timers.tick(100); } return p; };
    const semResposta = montar({ cair: true });
    const ciclo = novoCiclo();
    for (let i = 0; i < 3; i++) await andar(semResposta.volta(UMA, ciclo));
    const r = await andar(semResposta.volta(UMA, ciclo));
    assert.equal(semResposta.cliques(), 3);
    assert.equal(r.desistir, undefined);
    assert.match(r.motivo, /a esperar/);
    assert.equal(ciclo.estado.ucs['UC A'].gravacoesSemConfirmacao, 0);
});

test('com resposta boa e a página a cair na confirmação, conta para o limite', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    Object.assign(site, { lista: '', status: 200 });
    const deps = montar();
    const ciclo = novoCiclo({ 'UC A': { uc: 'UC A', fase: 'gravada', sucesso: false, tentativa: ['TP1'], gravacoesSemConfirmacao: 1 } });
    ciclo.gravacoesRespondidas = new Set(['UC A']);
    const p = deps.volta(UMA, ciclo);
    let fim = false; p.finally(() => { fim = true; });
    while (!fim) { await new Promise(r => setImmediate(r)); t.mock.timers.tick(500); }
    assert.equal(ciclo.estado.ucs['UC A'].gravacoesSemConfirmacao, 3, 'a que caiu (2) e a nova (3)');
    assert.equal((await p).desistir, true);
});

test('com a lista por ler não se descarta nada: fica incerta, continua a ser passageira, e não grava', async () => {
    Object.assign(site, { lista: '', status: 503 });
    const { volta, cliques } = montar();
    const ciclo = novoCiclo();
    await volta(UMA, ciclo);
    site.lista = null;
    assert.equal((await volta(UMA, ciclo)).fase, 'incerta');
    assert.equal(cliques(), 1);
    assert.equal(ciclo.estado.ucs['UC A'].passageira, true);
    assert.equal(ciclo.estado.ucs['UC A'].gravacoesSemConfirmacao, 1);
});

test('um reinício a meio de uma gravação continua a contar: não se sabe o que o servidor respondeu', () => {
    fs.writeFileSync(/** @type {string} */ (process.env.ESTADO_PATH), JSON.stringify({ versao: 1, atualizadoEm: null, ucs: { 'UC A': { uc: 'UC A', fase: 'gravada', sucesso: false, tentativa: ['TP1'], gravacoesSemConfirmacao: 2 } } }));
    const r = carregarEstado().ucs['UC A'];
    assert.deepEqual([r.fase, r.gravacoesSemConfirmacao, r.passageira], ['incerta', 3, undefined]);
});

test('à terceira falha do servidor avisa uma vez, para o dono poder ir fazendo à mão', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    Object.assign(site, { lista: '', status: 503 });
    pushes.length = 0;
    const { volta } = montar();
    const ciclo = novoCiclo();
    const uc = { nome: 'UC do aviso', opcoes: ['TP1'] }; // outro nome: o aviso é um por UC em cada execução
    for (let i = 0; i < 4; i++) await volta(uc, ciclo);
    t.mock.timers.tick(20_001);
    await volta(uc, ciclo);
    await volta(uc, ciclo);
    assert.equal(pushes.filter(p => /erro/.test(p)).length, 1, pushes.join('\n'));
});

test('uma resposta boa do servidor recomeça a conta das falhas; e um clique novo esquece a resposta do anterior', () => {
    const f = require('../src/falhasDoServidor');
    const ciclo = /** @type {any} */ ({});
    for (let i = 0; i < 3; i++) f.anotarFalha(ciclo, 'UC Z');
    assert.match(f.emEspera(ciclo, 'UC Z')?.motivo ?? '', /falhou ao gravar 3 vezes/);
    assert.equal(f.anotarResposta(ciclo, 'UC Z', 200), false);
    assert.equal(f.emEspera(ciclo, 'UC Z'), null);
    assert.equal(f.anotarFalha(ciclo, 'UC Z'), 1);
    assert.equal(f.foiRespondida(ciclo, 'UC Z'), true);
    f.esperarResposta(ciclo, 'UC Z');
    assert.equal(f.foiRespondida(ciclo, 'UC Z'), false);
});
