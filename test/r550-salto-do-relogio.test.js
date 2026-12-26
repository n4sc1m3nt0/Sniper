'use strict';
// R550: o relógio do computador pode ser acertado (pelo sistema, ou ao acordar) em qualquer altura, e não só enquanto o agendador espera. Quem conta o
// tempo compara-o com o relógio monótono, que ninguém acerta; o `inscrever` nunca começa tarde, e a janela dele não encolhe nem cresce com um salto.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { criarVigiaDoSalto, criarRelogioCorrigido } = require('../src/saltoDoRelogio');

/** Dois relógios à mão: `passa` anda com os dois, `salta` só com o da parede. */
function relogios() {
    let parede = 1_000_000, mono = 500;
    return { agora: () => parede, monotono: () => mono, passa: (/** @type {number} */ ms) => { parede += ms; mono += ms; }, salta: (/** @type {number} */ ms) => { parede += ms; } };
}
const respira = () => new Promise(r => setImmediate(r));

test('550: a vigia diz quanto o relógio saltou, uma só vez, e ignora a deriva pequena', () => {
    const r = relogios();
    const vigia = criarVigiaDoSalto(r);
    r.passa(3_600_000);
    assert.equal(vigia.saltoMs(), 0);
    r.salta(900);
    assert.equal(vigia.saltoMs(), 0, 'menos de 1 s não é um salto');
    r.salta(-20_900);
    assert.equal(vigia.saltoMs(), -20_900);
    assert.equal(vigia.saltoMs(), 0, 'já foi dito');
    r.salta(5000);
    vigia.aceitar();
    assert.equal(vigia.saltoMs(), 0, 'quem mediu o servidor depois do salto já conta com ele');
});

test('550: o relógio atrasa-se: corrige-se logo, antes de o servidor responder, e a medida nova acerta o resto', async () => {
    const r = relogios();
    /** @type {(m: any) => void} */
    let responder = () => {};
    /** @type {string[]} */
    const linhas = [];
    const relogio = criarRelogioCorrigido({ ...r, offsetMs: 300, medir: () => new Promise(res => { responder = res; }), log: m => linhas.push(m) });
    assert.equal(relogio.agora(), 1_000_000);
    r.passa(1000);
    r.salta(-20_000);
    assert.equal(relogio.agora(), 1_001_000, 'como se não tivesse saltado');
    assert.equal(linhas.length, 1);
    assert.match(linhas[0], /O relógio do computador saltou/);
    responder({ sincronizado: true, offsetMs: 20_340 });
    await respira();
    assert.equal(relogio.agora() + 300, r.agora() + 20_340, 'a hora do servidor é a medida');
});

test('550: o relógio adianta-se: pode ter sido o computador a dormir, por isso não se atrasa nada; a medida decide', async () => {
    const r = relogios();
    /** @type {(m: any) => void} */
    let responder = () => {};
    const relogio = criarRelogioCorrigido({ ...r, offsetMs: 0, medir: () => new Promise(res => { responder = res; }) });
    r.salta(20_000);
    assert.equal(relogio.agora(), 1_020_000);
    responder({ sincronizado: true, offsetMs: -20_000 });
    await respira();
    assert.equal(relogio.agora(), 1_000_000);
});

test('550: uma medida falhada, que lança ou apanhada por outro salto não estraga a correção', async () => {
    const r = relogios();
    /** @type {((m: any) => void)[]} */
    const respostas = [];
    let falha = false;
    const relogio = criarRelogioCorrigido({ ...r, offsetMs: 0, medir: () => (falha ? Promise.reject(new Error('sem rede')) : new Promise(res => respostas.push(res))) });
    r.salta(-10_000);
    assert.equal(relogio.agora(), 1_000_000);
    r.salta(-10_000); // salta outra vez enquanto a medida vai a caminho
    respostas[0]({ sincronizado: true, offsetMs: 20_000 }); // já com o segundo salto: contá-lo outra vez punha a hora 10 s à frente
    await respira();
    assert.equal(relogio.agora(), 1_000_000, 'a medida apanhada pelo salto não vale');
    assert.equal(respostas.length, 2, 'mediu outra vez');
    respostas[1]({ sincronizado: false, offsetMs: 0 });
    await respira();
    assert.equal(relogio.agora(), 1_000_000, 'sem resposta fica a correção feita');
    falha = true;
    r.salta(-5000);
    assert.equal(relogio.agora(), 1_000_000);
    await respira();
    assert.equal(relogio.agora(), 1_000_000);
});

test('550: sem hora H não há servidor a medir: só se corrige', () => {
    const r = relogios();
    const relogio = criarRelogioCorrigido({ ...r });
    r.salta(-3000);
    assert.equal(relogio.agora(), 1_000_000);
});

// ---------- as rondas ----------
const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r550-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });
const nucleo = /** @type {any} */ (require('../src/nucleo'));
let aoVoltar = () => {};
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.entrarNaPaginaDaUC = async () => true;
nucleo.guardarScreenshot = async () => {};
nucleo.classificarEstadoPagina = async () => { aoVoltar(); return 'inscricoes_fechadas'; };
const { criarCiclo } = require('../src/cicloDeInscricao');
const { carregarEstado } = require('../src/estado');

test('550: um salto do relógio a meio das rondas não acaba com a janela nem a estica', { timeout: 20000 }, async () => {
    const processar = criarCiclo({ executarInscricao: async () => ({}), fecharResultado: () => {}, fecharSemSucesso: () => {}, alertarUmaVez: async () => {} });
    const verdadeiro = Date.now;
    for (const saltoMs of [3_600_000, -3_600_000]) {
        let voltas = 0;
        aoVoltar = () => { if (++voltas === 2) Date.now = () => verdadeiro() + saltoMs; };
        const inicio = performance.now();
        try {
            await processar({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' }, [{ nome: 'UC A', opcoes: ['TP1'] }],
                { log: () => {}, timeoutEsperaMs: 1500, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), alvoMs: verdadeiro(), agora: verdadeiro });
        } finally { Date.now = verdadeiro; }
        const gasto = performance.now() - inicio;
        assert.ok(gasto > 1200 && gasto < 6000, `salto de ${saltoMs}: durou ${gasto} ms`);
        assert.ok(voltas >= 4, `continuou com o ritmo da abertura: ${voltas} voltas`);
    }
});

test('550: um salto do relógio durante as verificações não lhes dá mais tempo nem lho tira', async () => {
    const { executarVerificacoesDetalhe } = require('../src/pontosControlo');
    const verdadeiro = Date.now;
    /** @type {number[]} */
    const prazos = [];
    let salto = 0;
    Date.now = () => verdadeiro() + salto;
    try {
        await executarVerificacoesDetalhe({ prazoMs: 60_000, log: () => {}, correr: async (_c, _a, o) => {
            prazos.push(Number(o.prazoMs));
            salto = prazos.length % 2 ? -3_600_000 : 3_600_000;
            return { status: 0 };
        } });
    } finally { Date.now = verdadeiro; }
    assert.equal(prazos.length, 3);
    assert.ok(prazos.every(p => p > 50_000 && p <= 60_000), prazos.join(', '));
});
