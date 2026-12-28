'use strict';
// R554 (D480): o que se perdia à volta da abertura: um pedido que saía mesmo antes de H, a espera por guiões do fim da página, e as imagens da evidência.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { performance } = require('node:perf_hooks');
const { arrancarMock } = require('./ajudas/mock');
const { chromiumInstalado } = require('./ajudas/browsers');
const { esperaPelaAbertura } = require('../src/abertura');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r554-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
const naVerdade = { ...nucleo };
/** @type {{ uc: string, em: number }[]} */ let pedidas = [];
let demoraMs = 300;
let abreEm = 0;
nucleo.garantirNaListaDeInscricoes = async () => {};
nucleo.turmasNaLista = async () => '';
nucleo.guardarScreenshot = async () => {};
nucleo.entrarNaPaginaDaUC = async (/** @type {any} */ _p, /** @type {any} */ uc) => { pedidas.push({ uc: uc.nome, em: Date.now() }); await new Promise(r => setTimeout(r, demoraMs)); return true; };
nucleo.classificarEstadoPagina = async () => (/** @type {any} */ (pedidas.at(-1)).em >= abreEm ? 'inscricoes_abertas' : 'inscricoes_fechadas');
const { criarCiclo } = require('../src/cicloDeInscricao');
const { carregarEstado } = require('../src/estado');

test('554: quanto se espera na lista antes de H', () => {
    const e = (/** @type {number} */ faltaMs, /** @type {any} */ mais = {}) => esperaPelaAbertura({ faltaMs, incertezaMs: 30, voltaMs: 1000, ...mais });
    assert.equal(e(5000), 0, 'ainda cabe uma visita');
    assert.equal(e(1051), 0, 'a volta e 10%: ainda acaba antes');
    assert.equal(e(1040), 1090, 'já não cabe: espera-se por H, mais a incerteza e 20 ms');
    assert.equal(e(1), 51);
    assert.equal(e(-40), 10, 'H já passou por este relógio, mas a incerteza ainda não');
    assert.equal(e(-50), 0);
    assert.equal(e(1900, { voltaMs: undefined }), 1950, 'sem medida, conta-se com 2 s');
    assert.equal(e(5000, { voltaMs: 60_000 }), 0, 'um servidor lentíssimo não põe o sniper à espera mais do que 5 s');
    for (const incertezaMs of [undefined, NaN, -1, 401]) assert.equal(e(100, { incertezaMs }), 0, 'sem relógio certo não se espera');
    assert.equal(e(NaN), 0);
});

/** @param {any} opcoes */
async function voltas({ faltaMs, ucs = ['UC A', 'UC B', 'UC C'], ...opcoes }) {
    pedidas = [];
    fs.rmSync(path.join(pasta, 'estado.json'), { force: true });
    /** @type {string[]} */ const linhas = [];
    const alvoMs = abreEm = Date.now() + faltaMs;
    const processar = criarCiclo({ executarInscricao: async (_p, uc) => ({ uc: uc.nome, turma: 'TP1', sucesso: true, simulado: true }), fecharResultado: () => {}, fecharSemSucesso: () => {}, alertarUmaVez: async () => {} });
    const inicio = performance.now();
    const r = await processar({ on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' }, ucs.map((/** @type {string} */ nome) => ({ nome, opcoes: ['TP1'] })), { log: m => linhas.push(m), timeoutEsperaMs: 5000,
        credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), alvoMs, incertezaMs: 10, ritmo: { faltaMs: () => 0, pausaMs: () => 0 }, ...opcoes });
    return { r, linhas: linhas.join('\n'), alvoMs, gastoMs: performance.now() - inicio };
}

test('554: nenhum pedido sai em cima de H; o primeiro depois dela é o da UC mais importante, e sai logo', { timeout: 20_000 }, async () => {
    const v = await voltas({ faltaMs: 2500 }); // 300 ms por visita: cabem várias, e a última já não
    const antes = pedidas.filter(p => p.em < v.alvoMs);
    const depois = pedidas.filter(p => p.em >= v.alvoMs);
    assert.ok(antes.length >= 3, 'antes de H continua a olhar: o site pode abrir mais cedo');
    assert.ok(antes.every(p => p.em + demoraMs <= v.alvoMs + 40), 'uma visita que não acabava antes de H não saiu');
    assert.deepEqual(depois.map(p => p.uc), ['UC A', 'UC B', 'UC C']);
    assert.ok(depois[0].em - v.alvoMs >= 25 && depois[0].em - v.alvoMs < 130, `${depois[0].em - v.alvoMs} ms depois de H`);
    assert.equal(v.r.filter(x => x.sucesso).length, 3);
    assert.match(v.linhas, /à espera na lista/i);
});

test('554: sem a incerteza do relógio as voltas não param; e uma paragem interrompe a espera', { timeout: 20_000 }, async () => {
    const sem = await voltas({ faltaMs: 900, incertezaMs: undefined });
    assert.doesNotMatch(sem.linhas, /à espera na lista/i);
    const c = new AbortController();
    setTimeout(() => c.abort('teste'), 150);
    const v = await voltas({ faltaMs: 1800, sinalAbort: c.signal });
    assert.ok(v.gastoMs < 900, `${v.gastoMs} ms`);
    assert.equal(pedidas.length, 0, 'não pede nada depois da paragem');
});

test('554: não se espera pelos guiões do fim da página: a lista e a UC usam-se mal o conteúdo chega', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip('sem o Chromium do Playwright nesta máquina'); return; }
    const { mock, base } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', MOCK_GUIOES_MS: '1500', MOCK_UC_MS: '400' } });
    const browser = await require('playwright').chromium.launch();
    try {
        const page = await browser.newPage();
        await page.goto(`${base}/nonio/security/login.do`);
        await page.getByLabel('Utilizador').fill('x');
        await page.getByLabel('Palavra-chave').fill('x');
        await page.getByRole('button', { name: 'Entrar' }).click();
        await page.goto(`${base}/nonio/lista.do`);
        const medir = async (/** @type {() => Promise<any>} */ f) => { const t0 = performance.now(); await f(); return performance.now() - t0; };
        const levou = await medir(async () => assert.equal(await naVerdade.entrarNaPaginaDaUC(page, { nome: 'Estruturas Discretas' }), true));
        assert.ok(levou < 1200, `${levou} ms`);
        assert.match(page.url(), /uc\.do/, 'a marca da lista, a página de onde se saiu, não conta como a da UC');
        assert.equal(await naVerdade.classificarEstadoPagina(page), 'inscricoes_abertas');
        assert.equal((await naVerdade.linhasDaTurma(page, 'TP1')).length, 1);
        assert.ok(await medir(() => naVerdade.garantirNaListaDeInscricoes(page, () => {})) < 1000);
        assert.notEqual(await naVerdade.turmasNaLista(page, { nome: 'Estruturas Discretas' }), null);
        assert.equal(await page.evaluate(() => /** @type {any} */ (window).guiaoCorreu), undefined, 'os guiões do fim ainda não chegaram');
    } finally { await browser.close(); mock.kill(); }
});

test('554: sem a marca do fim do conteúdo espera-se pela página, como antes; e um erro dela não se cala', async () => {
    const { paginaPronta } = naVerdade;
    let carregou = false;
    await paginaPronta({ waitForLoadState: async () => { await new Promise(r => setTimeout(r, 30)); carregou = true; }, waitForSelector: () => Promise.reject(new Error('sem marca')) });
    assert.equal(carregou, true);
    await paginaPronta({ waitForLoadState: async () => {} }); // os dublês sem `waitForSelector`
    await assert.rejects(paginaPronta({ waitForLoadState: async () => { throw new Error('a página caiu'); }, waitForSelector: () => Promise.reject(new Error('sem marca')) }), /a página caiu/);
});

test('554: a evidência não tira fotografias quando tudo corre bem; guarda o HTML e as caixas marcadas, e fotografa o que correu mal', async () => {
    const { criarEvidenciaGravacao } = require('../src/evidencia');
    const correr = async (/** @type {any} */ depois) => {
        const page = /** @type {any} */ (new EventEmitter());
        let fotografias = 0;
        page.content = async () => '<main></main>';
        page.screenshot = async (/** @type {any} */ { path: f }) => { fotografias++; fs.writeFileSync(f, 'PNG'); };
        page.evaluate = async () => ['TP1'];
        page.url = () => 'https://mock.local/nonio/inscturmas/inscrever.do';
        const e = criarEvidenciaGravacao(page, { uc: 'UC', turmas: ['TP1'], diretorio: path.join(pasta, 'evidencias') });
        await e.antes({ estadoHttp: 200 });
        assert.equal(fotografias, 0, 'antes do «Gravar» não se fotografa: atrasava-o');
        page.emit('response', { request: () => ({ method: () => 'POST', url: () => 'https://mock.local/nonio/inscturmas/inscrever.do?method=submeter' }), status: () => 302 });
        const r = await e.depois(depois);
        return { r, fotografias };
    };
    const bem = await correr({ estadoHttp: 200 });
    assert.equal(bem.fotografias, 0);
    assert.deepEqual(/** @type {any} */ (bem.r.antes).marcadas, ['TP1']);
    assert.ok(bem.r.antes.html && bem.r.depois.html);
    assert.equal(/** @type {any} */ (bem.r.resposta)?.status, 302, 'o endereço do «Gravar» do site real também conta');
    for (const mal of [{ estadoHttp: 500 }, { estadoHttp: null }, { estadoHttp: 200, mensagens: ['Sem vagas'] }]) assert.equal((await correr(mal)).fotografias, 1, JSON.stringify(mal));
});

test('554: as letras de fora não se pedem: nem se procura o endereço', () => {
    const regra = require('../src/navegador').SEM_IMAGENS.find((/** @type {string} */ a) => a.startsWith('--host-resolver-rules='));
    assert.match(String(regra), /MAP fonts\.googleapis\.com ~NOTFOUND/);
});
