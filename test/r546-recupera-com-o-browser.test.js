'use strict';
// R546 (D470, D472): o ciclo de inscrição, com o Chromium verdadeiro contra o mock, quando a rede, o browser ou o servidor falham a meio. Só nesta máquina.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r546-'));
process.chdir(pasta);
process.env.DRY_RUN = 'false'; // só o mock desta máquina: o endereço é o do intermediário
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');

const { chromium } = require('playwright');
const { arrancarMock } = require('./ajudas/mock');
const { criarIntermediario } = require('./ajudas/intermediario');

/** @type {(p: { metodo: string, caminho: string, corpo: string }, n: number) => any} */
let regra = () => undefined;
let baseDoMock = '';
/** @type {any} */ let mock;
/** @type {any} */ let rede;
/** @type {any} */ let inscrever;
/** @type {any} */ let criarNavegador;

test.before(async () => {
    rede = await criarIntermediario(() => baseDoMock, (p, n) => regra(p, n));
    process.env.MOCK_BASE_URL = rede.base; // o bot lê-o ao carregar
    inscrever = require('../src/inscrever');
    ({ criarNavegador } = require('../src/navegador'));
});
test.after(() => { mock?.kill(); rede?.fechar(); process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const AM1 = { nome: 'Análise Matemática I', opcoes: ['TP1', 'TP2'] };
const TIC = { nome: 'Tecnologias da Informática e Computadores', perfis: { PL: ['PL9', 'PL10'], TP: ['TP1', 'TP2'] }, opcoes: ['PL9', 'PL10', 'TP1', 'TP2'] };
const GRAVAR = '/nonio/gravar.do';
const LOGIN = { estado: 302, destino: '/nonio/security/login.do', cookie: 'mockSessao=; Path=/; Max-Age=0' };
const recusa = (/** @type {string} */ texto) => ({ estado: 409, html: `<h1>Não foi possível gravar</h1><p role="alert">${texto}</p>` });

/** @param {{ ucs?: any[], regraDaRede?: typeof regra, opcoes?: any, env?: Record<string, string>, noInicio?: (vivo: any) => void }} [p] */
async function correr({ ucs = [AM1], regraDaRede = () => undefined, opcoes = {}, env = {}, noInicio = () => {} } = {}) {
    mock?.kill();
    ({ mock, base: baseDoMock } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0', ...env } }));
    fs.rmSync('estado.json', { force: true });
    rede.pedidos.length = 0;
    /** @type {string[]} */
    const linhas = [];
    let abertas = 0;
    const log = (/** @type {string} */ l) => { linhas.push(l); };
    const navegador = criarNavegador({ lancar: () => chromium.launch({ headless: true }), abrirContexto: (/** @type {any} */ b) => b.newContext(), aoAbrir: () => { abertas++; }, baseUrl: rede.base, log });
    /** @type {any} */ let page = await navegador.abrir();
    regra = regraDaRede;
    noInicio({ get page() { return page; } });
    const inicio = Date.now();
    try {
        const resultados = await inscrever.processarTodasSequencialmente(page, ucs, {
            log, timeoutEsperaMs: 25_000, credenciais: { utilizador: 'x', password: 'x' }, config: { notificacao: { ativa: false } }, paradoMs: 1500,
            reabrir: async () => { page = await navegador.abrir(); return page; }, ...opcoes
        });
        return { resultados, linhas, abertas, ms: Date.now() - inicio, paginas: navegador.contexto?.pages().length, gravacoes: rede.quantos('POST', GRAVAR) };
    } finally { regra = () => undefined; await navegador.fechar(); }
}

test('um pedido sem resposta não prende o bot: larga a página, abre outra (só uma) e inscreve', { timeout: 60_000 }, async () => {
    const r = await correr({ regraDaRede: (p, n) => (p.caminho.startsWith('/nonio/uc.do') && n === 1 ? { mudo: true } : undefined) });
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    assert.equal(r.abertas, 2);
    assert.equal(r.paginas, 1, 'uma aba só');
    assert.equal(r.gravacoes, 1);
    assert.ok(r.ms < 15_000, `demorou ${r.ms} ms`);
});

test('um 503 ao carregar em «Entrar» custa uma ronda, e não os 30 s de espera na página de login', { timeout: 60_000 }, async () => {
    const r = await correr({ regraDaRede: (p, n) => (p.metodo === 'POST' && p.caminho.startsWith('/nonio/security/login.do') && n === 1 ? { estado: 503, html: '<h1>Serviço indisponível</h1>' } : undefined), opcoes: { paradoMs: 35_000 } });
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    assert.ok(r.linhas.some(l => /HTTP 503/.test(l)), r.linhas.join('\n'));
    assert.ok(r.ms < 10_000, `demorou ${r.ms} ms`);
});

test('o «Gravar» que gravou mas ficou sem resposta confirma-se na lista, sem gravar outra vez', { timeout: 60_000 }, async () => {
    const r = await correr({ regraDaRede: p => (p.caminho.startsWith(GRAVAR) ? { mudo: true, depois: true } : undefined) });
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    assert.equal(r.resultados[0].turma, 'TP1');
    assert.equal(r.gravacoes, 1);
});

test('o «Gravar» que o servidor só trata mais tarde: a lista lê-se outra vez antes de concluir que não gravou', { timeout: 60_000 }, async () => {
    const r = await correr({
        env: { MOCK_GRAVAR_DELAY_MS: '3000' }, // mais do que o tempo até à 1.ª leitura (1,5 s), menos do que até à 2.ª (mais 2 s)
        regraDaRede: p => (p.caminho.startsWith(GRAVAR) ? { mudo: true, depois: true } : undefined)
    });
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    assert.equal(r.gravacoes, 1, r.linhas.join('\n'));
    assert.ok(r.linhas.some(l => /espero e leio-a outra vez/.test(l)), r.linhas.join('\n'));
});

test('o «Gravar» que se perdeu pelo caminho repete-se, depois de a lista dizer duas vezes que não gravou', { timeout: 60_000 }, async () => {
    const r = await correr({ regraDaRede: (p, n) => (p.caminho.startsWith(GRAVAR) && n === 1 ? { mudo: true } : undefined) });
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    assert.equal(r.gravacoes, 2);
});

test('a página que alguém fecha, ou o browser que morre, abre-se outra vez e a inscrição acaba', { timeout: 90_000 }, async () => {
    for (const matar of [(/** @type {any} */ v) => v.page.close(), (/** @type {any} */ v) => v.page.context().browser().close()]) {
        /** @type {any} */ let vivo;
        const r = await correr({ noInicio: v => { vivo = v; }, regraDaRede: async (p, n) => { if (p.caminho.startsWith('/nonio/uc.do') && n === 1) { await matar(vivo); return { mudo: true }; } } });
        assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
        assert.equal(r.paginas, 1);
        assert.equal(r.gravacoes, 1);
    }
});

test('a sessão que acaba no «Gravar»: entra outra vez, vê na lista que não gravou e grava', { timeout: 60_000 }, async () => {
    const r = await correr({ regraDaRede: (p, n) => (p.caminho.startsWith(GRAVAR) && n === 1 ? LOGIN : undefined) });
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    assert.equal(r.gravacoes, 2);
    assert.ok(rede.quantos('POST', '/nonio/security/login.do') >= 2);
});

test('a sessão que acaba no «Gravar» depois de o servidor gravar: confirma-se na lista, com um só «Gravar»', { timeout: 60_000 }, async () => {
    const r = await correr({ regraDaRede: async (p, n) => {
        if (!p.caminho.startsWith(GRAVAR) || n > 1) return undefined;
        await fetch(`${baseDoMock}${p.caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', cookie: 'mockSessao=1' }, body: p.corpo, redirect: 'manual' });
        return LOGIN;
    } });
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    assert.equal(r.gravacoes, 1);
});

test('uma recusa por falta de vaga com várias turmas: volta a ler a página e tenta outra vez, no máximo 3 vezes', { timeout: 90_000 }, async () => {
    const vaga = recusa('A vaga desta turma esgotou antes de confirmar a inscrição.');
    const uma = await correr({ ucs: [TIC], regraDaRede: (p, n) => (p.caminho.startsWith(GRAVAR) && n === 1 ? vaga : undefined) });
    assert.equal(uma.resultados[0].sucesso, true, uma.linhas.join('\n'));
    assert.equal(uma.gravacoes, 2);
    const sempre = await correr({ ucs: [TIC], regraDaRede: p => (p.caminho.startsWith(GRAVAR) ? vaga : undefined) });
    assert.equal(sempre.resultados[0].sucesso, false);
    assert.equal(sempre.resultados[0].desistir, true);
    assert.equal(sempre.gravacoes, 3, 'nunca em ciclo no «Gravar»');
});

test('um conflito de horário passa à opção seguinte; recusadas todas, pára sem as repetir', { timeout: 90_000 }, async () => {
    const conflito = recusa('Conflito de horário com uma unidade curricular já inscrita.');
    const uma = await correr({ regraDaRede: (p, n) => (p.caminho.startsWith(GRAVAR) && n === 1 ? conflito : undefined) });
    assert.equal(uma.resultados[0].sucesso, true, uma.linhas.join('\n'));
    assert.equal(uma.resultados[0].turma, 'TP2');
    const todas = await correr({ regraDaRede: p => (p.caminho.startsWith(GRAVAR) ? conflito : undefined) });
    assert.equal(todas.resultados[0].desistir, true, todas.linhas.join('\n'));
    assert.equal(todas.gravacoes, 2, 'uma por opção');
});

test('da lista ao «Gravar» vai-se a direito: a lista e a UC leem-se uma vez', { timeout: 60_000 }, async () => {
    const r = await correr();
    assert.equal(r.resultados[0].sucesso, true, r.linhas.join('\n'));
    const ate = rede.pedidos.findIndex((/** @type {any} */ p) => p.caminho.startsWith(GRAVAR));
    const antes = rede.pedidos.slice(0, ate).map((/** @type {any} */ p) => p.caminho.split('?')[0]);
    assert.equal(antes.filter((/** @type {string} */ c) => c === '/nonio/lista.do').length, 1, antes.join(' '));
    assert.equal(antes.filter((/** @type {string} */ c) => c === '/nonio/uc.do').length, 1, antes.join(' '));
});

test('o conflito de horário de uma opção de reserva vê-se depois de gravar, não antes', { timeout: 60_000 }, async () => {
    const r = await correr({ ucs: [{ nome: 'Estruturas Discretas', opcoes: ['TP1', 'TP3'] }], regraDaRede: (p, n) => (p.caminho.startsWith(GRAVAR) && n === 1 ? recusa('A vaga desta turma esgotou.') : undefined) });
    assert.equal(r.resultados[0].turma, 'TP3', r.linhas.join('\n'));
    const caminhos = rede.pedidos.map((/** @type {any} */ p) => p.caminho);
    const ultimaGravacao = caminhos.findLastIndex((/** @type {string} */ c) => c.startsWith(GRAVAR));
    const doHorario = caminhos.map((/** @type {string} */ c, /** @type {number} */ i) => (c.includes('method=actualizaDados') ? i : -1)).filter((/** @type {number} */ i) => i >= 0);
    assert.ok(doHorario.length > 0);
    assert.ok(doHorario.every((/** @type {number} */ i) => i > ultimaGravacao), 'o horário só depois do último «Gravar»');
});

test('uma página congelada de verdade larga-se em poucos segundos, também quando é preciso cortar os estilos', { timeout: 60_000 }, async () => {
    const casa = await criarIntermediario(() => baseDoMock, () => ({ estado: 200, html: '<p>olá</p>' }));
    const navegador = criarNavegador({ lancar: () => chromium.launch({ headless: true }), abrirContexto: (/** @type {any} */ b) => b.newContext(), baseUrl: casa.base });
    try {
        const congelada = await navegador.abrir();
        await congelada.goto(casa.base);
        congelada.evaluate(() => { for (;;); }).catch(() => {});
        await new Promise(r => setTimeout(r, 300));
        const inicio = Date.now();
        await navegador.semAspetoDeFora();
        const boa = await navegador.abrir();
        await boa.goto(casa.base, { timeout: 5000 });
        assert.equal(await boa.locator('p').textContent(), 'olá');
        assert.equal(congelada.isClosed(), true);
        assert.ok(Date.now() - inicio < 12_000, `demorou ${Date.now() - inicio} ms`);
    } finally { await navegador.fechar(); casa.fechar(); }
});

test('a caça que fica presa a ver os conflitos larga a página: o erro sobe, para recomeçar com um browser novo', { timeout: 60_000 }, async () => {
    mock?.kill();
    ({ mock, base: baseDoMock } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } }));
    Object.assign(process.env, { INFORESTUDANTE_USER: 'x', INFORESTUDANTE_PASS: 'x' });
    const { abrirSessao } = require('../src/caca-cli');
    /** @type {string[]} */ const linhas = [];
    const uc = { nome: 'Análise Matemática I', opcoes: ['TP99', 'TP1'] };
    const sessao = await abrirSessao({ config: {}, estado: { versao: 1, atualizadoEm: null, ucs: {} }, simular: true, log: l => { linhas.push(l); }, limiteDosConflitosMs: 1500 });
    try {
        await sessao.verConflitos?.(); // sem nada gravado, não faz nada
        await sessao.lerLista([uc]);
        await sessao.vagasDe(uc);
        const r = await sessao.inscrever(uc);
        assert.equal(r.turma, 'TP1', linhas.join('\n'));
        regra = p => (p.caminho.startsWith('/nonio/uc.do') ? { mudo: true } : undefined);
        await assert.rejects(async () => sessao.verConflitos?.(), /os conflitos de horário: tempo limite/);
        await sessao.verConflitos?.(); // já vistos: não se repetem

        // um erro diz se veio depois de uma recusa do servidor
        const inscrever = /** @type {any} */ (require('../src/inscrever'));
        const original = inscrever.executarInscricao;
        for (const recusou of [true, false]) {
            inscrever.executarInscricao = async (/** @type {any[]} */ ...a) => { if (recusou) a[4].recusou = true; throw new Error('HTTP 503'); };
            const outra = await abrirSessao({ config: {}, estado: { versao: 1, atualizadoEm: null, ucs: {} }, simular: true, log: () => {} });
            try { await assert.rejects(outra.inscrever(uc), (/** @type {any} */ e) => Boolean(e.depoisDaRecusa) === recusou && /503/.test(e.message)); } finally { await outra.fechar(); }
        }
        inscrever.executarInscricao = original;
    } finally { regra = () => undefined; await sessao.fechar(); }
});

test('o estilo que vem de outro site e fica pendurado deixa de se esperar; os guiões continuam', { timeout: 60_000 }, async () => {
    const outro = await criarIntermediario(() => baseDoMock, p => (p.caminho === '/guiao.js' ? { estado: 200, html: '' } : { mudo: true }));
    const casa = await criarIntermediario(() => baseDoMock, () => ({ estado: 200, html: `<link rel="stylesheet" href="http://localhost:${outro.porta}/estilo.css"><script src="http://localhost:${outro.porta}/guiao.js"></script><p>olá</p>` }));
    const navegador = criarNavegador({ lancar: () => chromium.launch({ headless: true }), abrirContexto: (/** @type {any} */ b) => b.newContext(), baseUrl: casa.base });
    try {
        const presa = await navegador.abrir();
        await assert.rejects(presa.goto(casa.base, { waitUntil: 'domcontentloaded', timeout: 1500 }), /Timeout/);
        await navegador.semAspetoDeFora();
        await navegador.semAspetoDeFora(); // a segunda vez não faz nada
        const boa = await navegador.abrir();
        await boa.goto(casa.base, { waitUntil: 'domcontentloaded', timeout: 5000 });
        assert.equal(await boa.locator('p').textContent(), 'olá');
        assert.ok(outro.quantos('GET', '/guiao.js') >= 2);
        assert.equal(presa.isClosed(), true);
    } finally { await navegador.fechar(); outro.fechar(); casa.fechar(); }
    await assert.rejects(navegador.abrir(), /já foi fechado/);
});
