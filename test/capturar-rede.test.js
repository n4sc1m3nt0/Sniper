'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { arrancarMock } = require('./ajudas/mock');
const { pedidoPermitido, camposDoCorpo, criarLimpador } = require('../src/redeSemSegredos');
const { registarRede } = require('../src/capturarRede');
const { pedidoDoGravar } = require('../src/gravarSemRede');

const RAIZ = path.join(__dirname, '..');
const BASE = 'https://inforestudante.uc.pt';

test('só passam leituras, o login e o filtro da lista; uma gravação nunca, com que método for', () => {
    const passa = (/** @type {string} */ metodo, /** @type {string} */ url) => pedidoPermitido({ metodo, url, base: BASE });
    assert.ok(passa('GET', `${BASE}/nonio/inscturmas/inscrever.do?args=1`));
    assert.ok(passa('GET', `${BASE}/nonio/inscturmas/inscrever.do?method=actualizaDados`));
    assert.ok(passa('POST', `${BASE}/nonio/security/login.do`));
    assert.ok(passa('POST', `${BASE}/nonio/security/login.do?method=submeter`), 'é assim que o site real faz o login');
    assert.equal(passa('POST', `${BASE}/nonio/inscturmas/login.do?method=submeter`), false);
    assert.ok(passa('POST', `${BASE}/nonio/inscturmas/listaInscricoes.do`));
    for (const [m, u] of [
        ['POST', `${BASE}/nonio/inscturmas/inscrever.do?method=submeter`], ['POST', `${BASE}/nonio/inscturmas/inscrever.do`],
        ['GET', `${BASE}/nonio/inscturmas/inscrever.do?method=submeter&inscrever=1`], ['POST', `${BASE}/nonio/gravar.do?id=x`], ['GET', `${BASE}/nonio/gravar.do`],
        ['PUT', `${BASE}/nonio/security/login.do`], ['POST', 'https://outro.pt/login.do'], ['GET', 'isto não é um endereço']
    ]) assert.equal(passa(m, u), false, `${m} ${u}`);
});

test('a palavra-passe, os cookies e o jsessionid saem de tudo; os nomes ficam', () => {
    const l = criarLimpador(['a b&ç123']);
    const c = l.cabecalhos([
        { name: 'Cookie', value: 'JSESSIONID=ABCDEF123; outro=1' },
        { name: 'Set-Cookie', value: 'NOVO=segredo99; Path=/nonio; HttpOnly' },
        { name: 'Authorization', value: 'Basic eHh4' },
        { name: 'Location', value: '/nonio/x.do;jsessionid=QQQ111?args=abc' }
    ]);
    assert.deepEqual(c.slice(0, 3).map(x => x.valor), ['JSESSIONID=[tirado]; outro=[tirado]', 'NOVO=[tirado]; Path=/nonio; HttpOnly', '[tirado]']);
    assert.match(c[3].valor, /^\/nonio\/x\.do;jsessionid=\[tirado\]\?args=sha256:[0-9a-f]{12}$/);
    const sujo = `ABCDEF123 segredo99 a b&ç123 ${encodeURIComponent('a b&ç123')} a+b%26%C3%A7123`;
    assert.doesNotMatch(l.texto(sujo), /ABCDEF|segredo99|123/);
    const corpo = Buffer.from('<input value="a b&amp;ç123">{"p":"a b&ç123"}').toString('latin1');
    assert.doesNotMatch(l.texto(corpo), /123/, 'num corpo lido byte a byte');
    assert.deepEqual(camposDoCorpo('username=eu&password=x'), ['username', 'password']);
});

test('contra o simulador: regista tudo, não escreve segredos e não envia nenhuma gravação', { timeout: 90_000 }, async () => {
    const PALAVRA = 'palavra-Muito&Secreta', UTILIZADOR = 'aluno-de-teste';
    const { mock, base, saida } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'capturar-rede-'));
    try {
        const r = spawnSync(process.execPath, [path.join(RAIZ, 'src', 'capturarRede.js'), '--ucs', '2'], {
            cwd, encoding: 'utf8', timeout: 80_000,
            env: { ...process.env, MOCK_BASE_URL: base, CAPTURAS_DIR: path.join(cwd, 'capturas'), INFORESTUDANTE_USER: UTILIZADOR, INFORESTUDANTE_PASS: PALAVRA }
        });
        assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
        const pasta = path.join(cwd, 'capturas', fs.readdirSync(path.join(cwd, 'capturas'))[0]);
        const resumo = JSON.parse(fs.readFileSync(path.join(pasta, 'resumo.json'), 'utf8'));
        const pedidos = JSON.parse(fs.readFileSync(path.join(pasta, 'pedidos.json'), 'utf8'));
        assert.equal(resumo.cadeiras, 2);
        assert.equal(resumo.atalhos.doLoginParaALista.deuALista, true);
        const login = pedidos.find((/** @type {any} */ p) => p.metodo === 'POST');
        assert.deepEqual(login.campos, ['utilizador', 'password']);
        assert.ok(login.resposta.some((/** @type {any} */ c) => c.nome === 'set-cookie'));
        assert.doesNotMatch(saida(), /gravar\.do/);
        const ficheiros = fs.readdirSync(pasta, { recursive: true }).map(f => path.join(pasta, String(f))).filter(f => fs.statSync(f).isFile());
        assert.ok(ficheiros.length > 5);
        for (const f of ficheiros) {
            assert.equal(fs.statSync(f).mode & 0o077, 0, f);
            const t = fs.readFileSync(f, 'utf8');
            for (const s of [PALAVRA, encodeURIComponent(PALAVRA), UTILIZADOR]) assert.ok(!t.includes(s), `${path.basename(f)} tem um segredo`);
        }
    } finally {
        mock.kill();
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('mesmo com o «Gravar» carregado de propósito, o pedido não chega ao servidor', { timeout: 60_000 }, async () => {
    const { mock, base, saida } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    const browser = await require('playwright').chromium.launch();
    try {
        const contexto = await browser.newContext();
        const registo = await registarRede(contexto, { base, limpador: criarLimpador() });
        const page = await contexto.newPage();
        await page.goto(`${base}/nonio/security/login.do`);
        await page.setContent(`<form method="POST" action="${base}/nonio/gravar.do?id=x"><input type="submit" id="botaoGravar" value="Gravar"></form>`);
        await page.click('#botaoGravar', { noWaitAfter: true });
        await page.waitForTimeout(300);
        assert.equal(registo.travados.length, 1);
        assert.doesNotMatch(saida(), /gravar\.do/);
    } finally {
        await browser.close();
        mock.kill();
    }
});

test('o pedido do «Gravar» de uma página real, sem rede', { timeout: 60_000 }, async () => {
    const html = fs.readFileSync(path.join(RAIZ, 'test', 'fixtures', 'real', '03-introducao-a-programacao-e-resolucao-de-problemas.html'), 'utf8');
    const p = await pedidoDoGravar(html, { url: `${BASE}/nonio/inscturmas/inscrever.do?args=ANON`, marcar: ['248290'] });
    assert.equal(p.url, `${BASE}/nonio/inscturmas/inscrever.do?method=submeter`);
    assert.equal(p.tipo, 'application/x-www-form-urlencoded');
    assert.deepEqual(new URLSearchParams(p.corpo).getAll('inscrever'), ['248290']);
});
