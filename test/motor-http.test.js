'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');
const { criarTransporte, criarCookies } = require('../src/httpTransporte');
const { entrar } = require('../src/httpLogin');
const { linhasDaLista, mudarParaTodos, abrirLista, abrirCadeira } = require('../src/httpLeitura');
const { loginFoiRecusado, loginAutomatico, irParaListaDeInscricoes } = require('../src/login');
const { entrarNaPaginaDaUC, guardarHtml } = require('../src/nucleo');
const { criarRitmo } = require('../src/ritmo');
const { semPalavraPasse } = require('../src/redeSemSegredos');
const { arrancarMock } = require('./ajudas/mock');

const FIXTURES = path.join(__dirname, 'fixtures');
const ler = (/** @type {string[]} */ ...p) => fs.readFileSync(path.join(FIXTURES, ...p), 'utf8');
const esperar = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms));

/** Um servidor como o da universidade: fecha uma ligação parada ao fim de 3 s. @param {(req: any, res: any, corpo: string) => void} responder */
async function servidor(responder) {
    /** @type {{ metodo: string, url: string, cookie: string, corpo: string }[]} */ const pedidos = [];
    const s = http.createServer((req, res) => {
        let corpo = '';
        req.on('data', d => { corpo += d; });
        req.on('end', () => { pedidos.push({ metodo: req.method ?? '', url: req.url ?? '', cookie: req.headers.cookie ?? '', corpo }); responder(req, res, corpo); });
    });
    s.keepAliveTimeout = 3000;
    await new Promise(r => { s.listen(0, '127.0.0.1', () => r(null)); });
    const base = `http://127.0.0.1:${/** @type {any} */ (s.address()).port}`;
    return { base, pedidos, fechar: () => { s.closeAllConnections(); s.close(); } };
}

test('a ligação viva atravessa os 3 s do servidor; sem isso, abre-se outra', { timeout: 20_000 }, async () => {
    const s = await servidor((_q, r) => r.end('ok'));
    const viva = criarTransporte({ base: s.base }), parada = criarTransporte({ base: s.base });
    const parar = viva.manterViva();
    try {
        await Promise.all([viva.abrir('/nonio/'), parada.abrir('/nonio/')]);
        await esperar(4500);
        const [a, b] = await Promise.all([viva.abrir('/nonio/'), parada.abrir('/nonio/')]);
        assert.deepEqual([a.ligacaoNova, viva.ligacoes()], [false, 1]);
        assert.deepEqual([b.ligacaoNova, parada.ligacoes()], [true, 2]);
    } finally { parar(); viva.fechar(); parada.fechar(); s.fechar(); }
});

test('gzip, cookies e redirecionamentos; um pedido de cada vez', async () => {
    let aoMesmoTempo = 0, maximo = 0;
    const s = await servidor((q, r) => {
        maximo = Math.max(maximo, ++aoMesmoTempo);
        setTimeout(() => {
            aoMesmoTempo--;
            if (q.url === '/nonio/a.do') return r.writeHead(302, { Location: '/nonio/b.do', 'Set-Cookie': ['S=um; Path=/nonio; HttpOnly', 'X=fora; Path=/outro'] }).end();
            r.writeHead(200, { 'Content-Encoding': 'gzip' }).end(zlib.gzipSync('Inscrições'));
        }, 20);
    });
    const t = criarTransporte({ base: s.base });
    try {
        const [r] = await Promise.all([t.abrir('/nonio/a.do'), t.abrir('/nonio/c.do')]);
        assert.deepEqual([r.html, r.caminho, maximo], ['Inscrições', '/nonio/b.do', 1]);
        assert.deepEqual(s.pedidos.map(p => p.cookie), ['', 'S=um', 'S=um']);
    } finally { t.fechar(); s.fechar(); }
    const c = criarCookies();
    c.juntar(['S=um; Path=/nonio'], '/');
    c.juntar(['S=; Path=/nonio; Max-Age=0'], '/');
    assert.equal(c.para('/nonio/x'), '');
});

test('nunca grava, nunca sai do site e nunca repete um envio', async () => {
    const s = await servidor((q, r) => {
        if (q.url === '/nonio/fora.do') return r.writeHead(302, { Location: 'http://127.0.0.1:1/x' }).end();
        if (q.method === 'POST') return q.socket.destroy();
        r.end('ok');
    });
    const t = criarTransporte({ base: s.base });
    try {
        for (const u of ['/nonio/inscturmas/inscrever.do?method=submeter', '/nonio/gravar.do?id=1']) await assert.rejects(t.enviarFormulario(u, [['inscrever', '1']]), /ainda não grava/);
        await assert.rejects(t.abrir('/nonio/inscturmas/inscrever.do?method=submeter'), /ainda não grava/);
        assert.equal(s.pedidos.length, 0);
        await assert.rejects(t.abrir('/nonio/fora.do'), /outro endereço/);
        await assert.rejects(t.enviarFormulario('/nonio/security/login.do', [['a', 'b']]));
        assert.equal(s.pedidos.filter(p => p.metodo === 'POST').length, 1);
    } finally { t.fechar(); s.fechar(); }
    assert.throws(() => criarTransporte({ base: 'https://inforestudante.uc.pt' }), /Isto é um teste/);
    assert.throws(() => criarTransporte({ base: 'http://inforestudante.uc.pt' }), /não é o site/);
});

test('um 503 não é uma página, e a pausa que o servidor pede é respeitada', async () => {
    const s = await servidor((_q, r) => r.writeHead(503, { 'Retry-After': '30' }).end('x'));
    const ritmo = criarRitmo({ baseUrl: s.base });
    const t = criarTransporte({ base: s.base, ritmo });
    try {
        await assert.rejects(t.abrir('/nonio/'), /servidor indisponível \(HTTP 503\)/);
        assert.ok(ritmo.faltaMs() > 25_000);
        await assert.rejects(t.abrir('/nonio/'), /pediu uma pausa/);
        assert.equal(s.pedidos.length, 1);
    } finally { t.fechar(); s.fechar(); }
});

/** O site com as páginas reais de login. @param {(r: any) => void} aoEnviar @param {string} [pagina] */
const siteDeLogin = (aoEnviar, pagina = ler('login', 'pagina.html')) => servidor((q, r) => (q.method === 'POST' ? aoEnviar(r) : r.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' }).end(q.url.includes('dashboard') ? 'Bem-vindo' : pagina)));
const CREDENCIAIS = { utilizador: 'aluno-x', password: 'Inventada&1' };

test('login: a página real, os três campos que o browser envia, e entra', async () => {
    const s = await siteDeLogin(r => r.writeHead(302, { Location: '/nonio/dashboard/dashboard.do' }).end());
    const t = criarTransporte({ base: s.base });
    try {
        assert.equal((await entrar(t, CREDENCIAIS)).caminho, '/nonio/dashboard/dashboard.do');
        const envio = s.pedidos.find(p => p.metodo === 'POST');
        assert.equal(envio?.url, '/nonio/security/login.do?method=submeter');
        assert.deepEqual([...new URLSearchParams(envio?.corpo)], [['tipoCaptcha', ''], ['username', 'aluno-x'], ['password', 'Inventada&1']]);
    } finally { t.fechar(); s.fechar(); }
});

test('login recusado: sabe-se logo, diz o motivo e o captcha, um só envio', async () => {
    const s = await siteDeLogin(r => r.end(ler('login', 'recusado.html')));
    const t = criarTransporte({ base: s.base });
    try {
        await assert.rejects(entrar(t, CREDENCIAIS), (/** @type {any} */ e) => {
            assert.ok(loginFoiRecusado(e));
            assert.match(e.message, /Utilizador ou palavra-chave inválidos.*captcha/);
            assert.doesNotMatch(e.message, /Inventada|aluno-x/);
            return true;
        });
        assert.equal(s.pedidos.filter(p => p.metodo === 'POST').length, 1);
    } finally { t.fechar(); s.fechar(); }
});

test('com um captcha já pedido, a palavra-passe nem sai', async () => {
    const s = await siteDeLogin(r => r.end(), ler('login', 'recusado.html'));
    const t = criarTransporte({ base: s.base });
    try {
        await assert.rejects(entrar(t, CREDENCIAIS), e => loginFoiRecusado(e));
        assert.equal(s.pedidos.length, 1);
    } finally { t.fechar(); s.fechar(); }
});

test('o motor atual também reconhece a recusa sem esperar 30 s', { timeout: 15_000 }, async () => {
    // São os guiões do site que mostram o formulário e dão nome aos campos; aqui não há.
    const s = await siteDeLogin(r => r.end(ler('login', 'recusado.html')), ler('login', 'pagina.html').replace('</head>', '<style>#contentLogin { display: block !important }</style></head>')
        .replace('id="username"', 'id="username" aria-label="Utilizador"').replace('id="password1"', 'id="password1" aria-label="Palavra-chave"'));
    const browser = await require('playwright').chromium.launch();
    const antes = process.env.MOCK_BASE_URL;
    try {
        process.env.MOCK_BASE_URL = s.base;
        const contexto = await browser.newContext();
        await contexto.route(u => u.host !== new URL(s.base).host, r => r.abort());
        const inicio = Date.now();
        await assert.rejects(loginAutomatico(await contexto.newPage(), 'aluno-x', 'x'), e => loginFoiRecusado(e) && /inválidos.*captcha/.test(/** @type {Error} */ (e).message));
        assert.ok(Date.now() - inicio < 10_000);
    } finally {
        if (antes === undefined) delete process.env.MOCK_BASE_URL; else process.env.MOCK_BASE_URL = antes;
        await browser.close(); s.fechar();
    }
});

test('uma página guardada nunca leva a palavra-passe que o site devolve', async () => {
    const html = '<input type="text" value="fica"><input value="a>b&amp;c" type="password" name="p"><INPUT TYPE=\'password\' VALUE=\'x y\'><input type=password value=solta>';
    assert.equal(semPalavraPasse(html), '<input type="text" value="fica"><input value="" type="password" name="p"><INPUT TYPE=\'password\' VALUE=""><input type=password value="">');
    const cwd = process.cwd(), pasta = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'motor-http-'));
    try {
        process.chdir(pasta);
        const ficheiro = await guardarHtml({ content: async () => html }, 'x');
        assert.doesNotMatch(fs.readFileSync(String(ficheiro), 'utf8'), /a>b|x y|solta/);
    } finally { process.chdir(cwd); fs.rmSync(pasta, { recursive: true, force: true }); }
    for (const f of ['nucleo.js', 'evidencia.js', 'capturar.js']) {
        const codigo = fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
        assert.equal(codigo.match(/page\.content\(\)/g)?.length, codigo.match(/semPalavraPasse\(await page\.content\(\)\)/g)?.length, f);
    }
});

test('o filtro «Período Letivo»: só se muda quando não está em «Todos»', () => {
    const real = ler('real', 'lista.html');
    assert.equal(mudarParaTodos(real), null);
    const outro = real.replace('value="TODOS" selected="selected"', 'value="TODOS"').replace('value="2SEMESTRAL"', 'value="2SEMESTRAL" selected="selected"');
    assert.deepEqual(mudarParaTodos(outro), { destino: '/nonio/inscturmas/listaInscricoes.do', campos: [['periodoLectivo', 'TODOS']] });
});

const { lerTurmasDaPagina } = require('../src/turmasDaPagina');
/** O que o browser vê: as linhas da lista e as turmas, pelo DOM. Não usa nada do que está a ser testado. */
const peloDom = () => {
    const limpo = (/** @type {any} */ e) => (e?.innerText ?? e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    document.querySelectorAll('sup').forEach(n => n.remove()); // as notas de rodapé não são do código nem do nome
    const folhas = [...document.querySelectorAll('tr')].filter(l => !l.querySelector('tr'));
    return {
        lista: folhas.filter(l => [...l.querySelectorAll('a[href]')].filter(a => limpo(a) === 'Inscrições').length === 1)
            .map(l => ({ celulas: [...l.querySelectorAll('td')].map(limpo), destino: [...l.querySelectorAll('a[href]')].find(a => limpo(a) === 'Inscrições')?.getAttribute('href') })),
        turmas: folhas.filter(l => l.querySelector('input[name="visibilidade"]')).map(l => {
            const th = [...(l.closest('table')?.querySelectorAll('th') ?? [])].map(limpo), td = [...l.querySelectorAll('td')].map(limpo);
            const caixa = /** @type {HTMLInputElement | null} */ (l.querySelector('input[name="inscrever"]'));
            return { codigo: td[th.indexOf('Turma')], id: l.querySelector('input[name="visibilidade"]')?.getAttribute('value'), vagas: Number(td[th.indexOf('Vagas')]), estado: !th.includes('Inscrever') ? 'sem-coluna' : !caixa ? 'sem-vagas' : caixa.defaultChecked ? 'escolhida' : 'livre' };
        })
    };
};

test('as 11 páginas reais: o motor lê o mesmo que o browser', { timeout: 60_000 }, async () => {
    const browser = await require('playwright').chromium.launch();
    try {
        const contexto = await browser.newContext({ javaScriptEnabled: false, offline: true });
        const page = await contexto.newPage();
        let linhas = 0, turmas = 0;
        for (const f of fs.readdirSync(path.join(FIXTURES, 'real')).filter(n => n.endsWith('.html'))) {
            const html = ler('real', f);
            await page.setContent(html, { waitUntil: 'commit' });
            const visto = await page.evaluate(peloDom);
            assert.deepEqual(linhasDaLista(html), visto.lista, f);
            assert.deepEqual(lerTurmasDaPagina(html).turmas.map(({ codigo, id, vagas, estado }) => ({ codigo, id, vagas, estado })), visto.turmas, f);
            linhas += visto.lista.length; turmas += visto.turmas.length;
        }
        assert.ok(linhas >= 5 && turmas >= 20, `comparou ${linhas} cadeiras e ${turmas} turmas`);
    } finally { await browser.close(); }
});

test('contra o simulador: do login à cadeira, o mesmo que o Playwright, numa ligação', { timeout: 60_000 }, async () => {
    const { mock, base, saida } = await arrancarMock({ env: { ...process.env, MOCK_DELAY_MS: '0' } });
    const browser = await require('playwright').chromium.launch();
    const antes = process.env.MOCK_BASE_URL;
    const t = criarTransporte({ base, ritmo: criarRitmo({ baseUrl: base }) });
    try {
        process.env.MOCK_BASE_URL = base;
        const lista = await abrirLista(t, await entrar(t, CREDENCIAIS));
        const nomes = linhasDaLista(lista.html).map(l => l.celulas[1]);
        assert.ok(nomes.length >= 3);
        const page = await browser.newPage();
        await loginAutomatico(page, 'u', 'p');
        for (const nome of nomes) {
            const nossa = await abrirCadeira(t, lista, { nome });
            await irParaListaDeInscricoes(page);
            assert.ok(await entrarNaPaginaDaUC(page, { nome }));
            const vistas = (await page.evaluate(peloDom)).turmas;
            assert.ok(vistas.length);
            assert.deepEqual(nossa?.turmas.map(({ codigo, id, vagas, estado }) => ({ codigo, id, vagas, estado })), vistas, nome);
            await page.goto(`${base}/nonio/`);
        }
        assert.equal(await abrirCadeira(t, lista, { nome: 'Cadeira que não existe' }), null);
        assert.equal(t.ligacoes(), 1);
        assert.doesNotMatch(saida(), /gravar\.do/);
    } finally {
        if (antes === undefined) delete process.env.MOCK_BASE_URL; else process.env.MOCK_BASE_URL = antes;
        t.fechar(); await browser.close(); mock.kill();
    }
});
