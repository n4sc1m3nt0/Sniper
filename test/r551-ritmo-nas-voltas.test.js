'use strict';
// R551 (D479): quem conduz as voltas (a inscrição, o aquecimento, a procura de vaga) cumpre a pausa que o site pede, e continua logo a seguir.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r551-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });
const nucleo = /** @type {any} */ (require('../src/nucleo'));
const naVerdade = { classificar: nucleo.classificarEstadoPagina, navegar: nucleo.navegarComRetries };
let aoVer = async () => 'inscricoes_fechadas';
let aoChegar = async () => {};
nucleo.garantirNaListaDeInscricoes = () => aoChegar();
nucleo.entrarNaPaginaDaUC = async () => true;
nucleo.guardarScreenshot = async () => {};
nucleo.classificarEstadoPagina = () => aoVer();
const { criarCiclo } = require('../src/cicloDeInscricao');
const { carregarEstado } = require('../src/estado');
const { criarRitmo } = require('../src/ritmo');
const { registarEstadoHttp, exigirServidorDisponivel } = require('../src/estadoHttp');
const { classificarErro } = require('../src/erros');
const { aquecerSessao } = require('../src/warmup');
const { cacar } = require('../src/cacaAsVagas');
const { SEM_IMAGENS } = require('../src/navegador');
const { chromiumInstalado } = require('./ajudas/browsers');

/** @param {any} opcoes */
async function voltas(opcoes) {
    /** @type {string[]} */ const linhas = [];
    /** @type {string[]} */ const alertas = [];
    let reaberturas = 0;
    const page = opcoes.page ?? { on() {}, url: () => 'https://exemplo.invalid/nonio/lista.do' };
    const processar = criarCiclo({ executarInscricao: async () => ({ uc: 'UC A', turma: 'TP1', sucesso: true, simulado: true }), fecharResultado: () => {}, fecharSemSucesso: () => {}, alertarUmaVez: async (chave, _t, corpo) => { alertas.push(`${chave}: ${corpo}`); } });
    const inicio = performance.now();
    const r = await processar(page, [{ nome: 'UC A', opcoes: ['TP1'] }], { log: m => linhas.push(m), timeoutEsperaMs: 2000, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: carregarEstado(), alvoMs: Date.now(), reabrir: async () => { reaberturas++; return page; }, ...opcoes });
    aoVer = async () => 'inscricoes_fechadas';
    aoChegar = async () => {};
    return { r, linhas: linhas.join('\n'), alertas, reaberturas, gastoMs: performance.now() - inicio };
}
/** @param {number} faltaMs */
const pausaDe = faltaMs => { const ate = performance.now() + faltaMs; return { faltaMs: () => Math.max(0, ate - performance.now()), pausaMs: () => 0 }; };

test('551: enquanto o site pede uma pausa não se lhe pede nada; a inscrição segue mal ela acaba', { timeout: 20_000 }, async () => {
    const ritmo = pausaDe(700);
    const cedo = /** @type {number[]} */ ([]);
    aoChegar = async () => { cedo.push(ritmo.faltaMs()); };
    aoVer = async () => 'inscricoes_abertas';
    const v = await voltas({ ritmo });
    assert.equal(v.r[0].sucesso, true);
    assert.ok(cedo.length > 0 && cedo.every(ms => ms === 0), `pediu a lista com ${cedo} ms por esperar`);
    assert.ok(v.gastoMs >= 690 && v.gastoMs < 1900, `${v.gastoMs} ms`);
    assert.match(v.linhas, /O site pediu uma pausa: volto a consultá-lo daqui a 1 s/);
    assert.deepEqual(v.alertas, [], 'uma pausa curta não se avisa');
});

test('551: uma pausa pedida já a meio das voltas também se cumpre', { timeout: 20_000 }, async () => {
    /** @type {ReturnType<typeof pausaDe> | null} */ let pedida = null;
    let vistas = 0;
    aoChegar = async () => { if (pedida) assert.equal(pedida.faltaMs(), 0, 'pediu a lista durante a pausa'); };
    aoVer = async () => { if (++vistas === 1) { pedida = pausaDe(600); return 'servico_indisponivel'; } return 'inscricoes_abertas'; };
    const v = await voltas({ ritmo: { faltaMs: () => pedida?.faltaMs() ?? 0, pausaMs: () => 0 } });
    assert.equal(v.r[0].sucesso, true);
    assert.doesNotMatch(v.linhas, /ERRO/);
    assert.ok(v.gastoMs >= 590, `${v.gastoMs} ms`);
});

test('551: uma pausa comprida avisa-se, com o plano para fazer à mão, e não passa do fim da janela', { timeout: 20_000 }, async () => {
    const v = await voltas({ ritmo: pausaDe(600_000), timeoutEsperaMs: 600 });
    assert.ok(v.gastoMs < 1500, `${v.gastoMs} ms`);
    assert.match(v.alertas[0], /^site-pede-pausa: .*600 s[\s\S]*UC A/);
    assert.equal(v.r[0].sucesso, false);
});

test('551: um pedido de paragem interrompe a espera', { timeout: 20_000 }, async () => {
    const c = new AbortController();
    setTimeout(() => c.abort('teste'), 200);
    const v = await voltas({ ritmo: pausaDe(10_000), timeoutEsperaMs: 9000, sinalAbort: c.signal });
    assert.ok(v.gastoMs < 1500, `${v.gastoMs} ms`);
});

test('551: a pausa pedida a meio de um passo não é uma falha: não se abre outra página nem se diz que o site mudou', { timeout: 20_000 }, async () => {
    let vez = 0;
    aoChegar = async () => { if (++vez <= 3) throw Object.assign(new Error('o site pediu uma pausa; faltam 9 s'), { code: 'PAUSA_PEDIDA' }); };
    aoVer = async () => 'inscricoes_abertas';
    const v = await voltas({ ritmo: pausaDe(0), alertaDoSiteMs: 1 });
    assert.equal(v.r[0].sucesso, true);
    assert.equal(v.reaberturas, 0);
    assert.doesNotMatch(v.linhas, /ERRO/);
    assert.deepEqual(v.alertas, []);
});

test('551: na abertura, a pausa entre voltas é a do ritmo', { timeout: 20_000 }, async () => {
    const contar = async (/** @type {number} */ pausaMs) => {
        let n = 0;
        aoVer = async () => { n++; await new Promise(r => setTimeout(r, 5)); return 'inscricoes_fechadas'; };
        await voltas({ ritmo: { faltaMs: () => 0, pausaMs: () => pausaMs }, timeoutEsperaMs: 1000 });
        return n;
    };
    const semPausa = await contar(0);
    const comPausa = await contar(400);
    assert.ok(semPausa > 30, `${semPausa} voltas sem pausa`);
    assert.ok(comPausa >= 2 && comPausa <= 4, `${comPausa} voltas com 400 ms`);
});

test('551: um 429 é o servidor sem mãos a medir, e não uma página desconhecida', async () => {
    const page = { on() {}, url: () => 'https://exemplo.invalid/nonio/uc.do', locator: () => ({ innerText: async () => 'Demasiados pedidos' }) };
    registarEstadoHttp(page, 429);
    assert.equal(await naVerdade.classificar(page), 'servico_indisponivel');
    assert.throws(() => exigirServidorDisponivel(page, 'na lista'), /HTTP 429/);
    assert.equal(classificarErro(new Error('servidor indisponível (HTTP 429) na lista')), 'servico_indisponivel');
    assert.equal(classificarErro({ status: 429 }), 'servico_indisponivel');
    registarEstadoHttp(page, 404);
    exigirServidorDisponivel(page, 'na lista');
    aoVer = async () => 'servico_indisponivel';
    registarEstadoHttp(page, 429);
    assert.match((await voltas({ page, timeoutEsperaMs: 300 })).linhas, /Demasiados pedidos ao site \(HTTP 429\)/);
});

test('551: navegar com o site em pausa não repete o pedido', async () => {
    let idas = 0;
    const page = { on() {}, goto: async () => { idas++; } };
    const ritmo = criarRitmo({ baseUrl: 'https://exemplo.invalid' });
    /** @type {any} */ let ouvir;
    ritmo.ligar(Object.assign(page, { on: (/** @type {string} */ n, /** @type {any} */ f) => { if (n === 'response') ouvir = f; } }));
    ouvir({ request: () => ({ url: () => 'https://exemplo.invalid/nonio/', resourceType: () => 'document' }), status: () => 503, headers: () => ({ 'retry-after': '30' }) });
    /** @type {string[]} */ const linhas = [];
    await assert.rejects(naVerdade.navegar(page, 'https://exemplo.invalid/nonio/', (/** @type {string} */ m) => linhas.push(m)), /pediu uma pausa/);
    assert.equal(idas, 0);
    assert.deepEqual(linhas, []);
});

test('551: o aquecimento não renova a sessão durante a pausa, e um 429 não passa por sessão ativa', async () => {
    let relogio = 0, idas = 0;
    /** @type {string[]} */ const linhas = [];
    await aquecerSessao({
        page: { evaluate: async () => { idas++; return { status: 429, url: 'https://exemplo.invalid/nonio/' }; } }, alvoMs: 200_000, agora: () => relogio, log: m => linhas.push(m),
        esperarFn: async ms => { relogio += ms; }, pausaPedidaMs: () => (relogio <= 90_000 ? 1000 : 0)
    });
    assert.equal(idas, 3, 'aos 120, 150 e 180 s');
    assert.doesNotMatch(linhas.join('\n'), /sessão ativa/);
    assert.match(linhas.join('\n'), /HTTP 429/);
});

test('551: a procura de vaga espera o que o site pediu, sem deixar de acordar de 15 em 15 minutos', async () => {
    const pausas = async (/** @type {number} */ pedidaMs) => {
        /** @type {number[]} */ const p = [];
        let relogio = 0;
        await cacar({
            ucs: /** @type {any} */ ([{ nome: 'UC A', opcoes: ['TP1'] }]), registoDe: () => undefined, inscreverSozinho: false, simular: true, intervaloMs: 60_000, duracaoMs: 7_200_000, log: () => {}, avisar: () => {}, agora: () => relogio,
            abrir: async () => /** @type {any} */ ({ lerLista: async () => new Map([['UC A', '']]), vagasDe: async () => [], fechar: async () => {} }),
            dormir: async ms => { p.push(ms); relogio = p.length > 1 ? 8_000_000 : ms; }, pausaPedidaMs: () => pedidaMs
        });
        return p[0];
    };
    assert.equal(await pausas(0), 60_000);
    assert.equal(await pausas(300_000), 300_000);
    assert.equal(await pausas(5_000_000), 900_000);
});

test('551: o browser não pede imagens nem letras, e uma ligação feita só de uma imagem continua a poder carregar-se', { timeout: 60_000 }, async t => {
    if (!chromiumInstalado()) { t.skip('sem o Chromium do Playwright nesta máquina'); return; }
    /** @type {string[]} */ const pedidos = [];
    const servidor = http.createServer((q, r) => {
        pedidos.push(String(q.url));
        r.writeHead(200, { 'Content-Type': q.url === '/s.css' ? 'text/css' : q.url === '/g.js' ? 'text/javascript' : 'text/html' });
        r.end(q.url === '/s.css' ? '@font-face{font-family:Z;src:url(/z.ttf)}body{font-family:Z}' : q.url === '/g.js' ? 'document.title="correu"' : '<link rel=stylesheet href=/s.css><script src=/g.js></script><p>texto</p><a href="/sel"><img src="/a.png" alt="Selecionar"></a><a href="/x" id=muda><img src="/b.png"></a>');
    });
    await new Promise(r => servidor.listen(0, '127.0.0.1', () => r(undefined)));
    const browser = await require('playwright').chromium.launch({ args: SEM_IMAGENS });
    try {
        const page = await browser.newPage();
        await page.goto(`http://127.0.0.1:${/** @type {any} */ (servidor.address()).port}/`, { waitUntil: 'networkidle' });
        assert.deepEqual(pedidos.filter(p => p !== '/favicon.ico').sort(), ['/', '/g.js', '/s.css']);
        assert.equal(await page.title(), 'correu');
        await page.locator('#muda').click({ trial: true, timeout: 2000 });
        await page.getByRole('link', { name: 'Selecionar', exact: true }).click({ timeout: 2000 });
        assert.match(page.url(), /\/sel$/);
    } finally { await browser.close(); servidor.close(); }
});
