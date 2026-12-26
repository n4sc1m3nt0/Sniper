'use strict';
// C5.4h2 (AN-M3, auditoria da R369): cobertura do que corre antes da hora H, `src/warmup.js` (a sessão aquecida) e `src/preflight.js`
// (a verificação do dia anterior). Só testes: nenhum código do produto muda. Sem rede e sem browser: o relógio e as esperas vêm injetados,
// o servidor de datas é um HTTP local, e o Chromium, o login e a leitura da lista são substituídos por `mock.method` nos próprios módulos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { mock } = require('node:test');

const RAIZ = path.join(__dirname, '..');
const { aquecerSessao, esperar } = require('../src/warmup');
const preflight = require('../src/preflight');

// ---------------------------------------------------------------------------------------------------------------------------------
// warmup.js: `esperar`
// ---------------------------------------------------------------------------------------------------------------------------------

test('C5.4h2: esperar resolve quando o tempo passa', async () => {
    const inicio = Date.now();
    await esperar(30);
    assert.ok(Date.now() - inicio >= 25, 'esperou o tempo pedido');
});

test('C5.4h2: esperar com o sinal já abortado resolve logo, sem esperar o tempo todo', async () => {
    const controlador = new AbortController();
    controlador.abort();
    const inicio = Date.now();
    await esperar(60_000, controlador.signal);
    assert.ok(Date.now() - inicio < 1000);
});

test('C5.4h2: esperar resolve quando o sinal é abortado a meio e não deixa o temporizador a correr', async () => {
    const controlador = new AbortController();
    const inicio = Date.now();
    setTimeout(() => controlador.abort(), 20);
    await esperar(60_000, controlador.signal);
    assert.ok(Date.now() - inicio < 1000);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// warmup.js: `aquecerSessao`
// ---------------------------------------------------------------------------------------------------------------------------------

/** Um relógio e uma espera falsos: a espera avança o relógio. Devolve também o registo e os pedidos à página. */
function aparelho(/** @type {any} */ opcoesDoTeste = {}) {
    const { respostas = [{ status: 200, url: 'http://mock/nonio/' }], ...extra } = opcoesDoTeste;
    const estado = /** @type {{ agora: number, pings: number, esperas: number[], logs: string[], navegou: any[], recuperou: number }} */ ({ agora: 0, pings: 0, esperas: [], logs: [], navegou: [], recuperou: 0 });
    const page = /** @type {any} */ ({
        evaluate: async () => {
            const r = respostas[Math.min(estado.pings, respostas.length - 1)];
            estado.pings++;
            if (r instanceof Error) throw r;
            return r;
        },
        goto: async (/** @type {string} */ url, /** @type {any} */ opcoes) => { estado.navegou.push({ url, opcoes }); }
    });
    const opcoes = {
        page,
        agora: () => estado.agora,
        esperarFn: async (/** @type {number} */ ms) => { estado.esperas.push(ms); estado.agora += ms; },
        log: (/** @type {string} */ m) => estado.logs.push(m),
        recuperarSessao: async () => { estado.recuperou++; },
        ...extra
    };
    return { estado, opcoes };
}

test('C5.4h2: alvo que não é um número: não espera, não escreve nada e não toca na página', async () => {
    const { estado, opcoes } = aparelho();
    await aquecerSessao({ ...opcoes, alvoMs: NaN });
    assert.deepEqual(estado.logs, []);
    assert.deepEqual(estado.esperas, []);
    assert.equal(estado.pings, 0);
});

test('C5.4h2: a mensagem inicial conta os minutos que faltam por excesso e tem em conta o desvio do relógio do servidor', async () => {
    const a = aparelho();
    await aquecerSessao({ ...a.opcoes, alvoMs: 90_001, intervaloMs: 60_000 });
    assert.match(a.estado.logs[0], /até 2 min/, '90,001 s faltam: arredonda para 2 min');

    const b = aparelho();
    await aquecerSessao({ ...b.opcoes, alvoMs: 90_001, offsetMs: 60_000, intervaloMs: 60_000 });
    assert.match(b.estado.logs[0], /até 1 min/, 'com o servidor 60 s adiantado faltam só 30,001 s');
});

test('C5.4h2: alvo já passado: avisa 0 min, não espera e não faz keep-alive', async () => {
    const { estado, opcoes } = aparelho();
    estado.agora = 1000;
    await aquecerSessao({ ...opcoes, alvoMs: 500 });
    assert.match(estado.logs[0], /até 0 min/);
    assert.equal(estado.logs.length, 1);
    assert.equal(estado.pings, 0);
});

test('C5.4h2: a espera nunca passa do que falta para o alvo e o desvio do servidor conta', async () => {
    const { estado, opcoes } = aparelho();
    await aquecerSessao({ ...opcoes, alvoMs: 100, offsetMs: 30, intervaloMs: 50 });
    assert.deepEqual(estado.esperas, [50, 20], 'faltam 70 ms: 50 e depois só 20');
    assert.equal(estado.pings, 1, 'o ping a seguir à última espera não se faz: o alvo já chegou');
});

test('C5.4h2: sessão ativa: regista que o keep-alive concluiu', async () => {
    const { estado, opcoes } = aparelho();
    await aquecerSessao({ ...opcoes, alvoMs: 50, intervaloMs: 20 });
    assert.equal(estado.pings, 2);
    assert.equal(estado.logs.filter(l => l === 'Keep-alive concluído; sessão ativa.').length, 2);
    assert.equal(estado.recuperou, 0);
    assert.deepEqual(estado.navegou, []);
});

test('C5.4h2: um 5xx não renova a sessão: avisa e tenta no intervalo seguinte', async () => {
    const { estado, opcoes } = aparelho({ respostas: [{ status: 503, url: 'http://mock/nonio/' }, { status: 200, url: 'http://mock/nonio/' }] });
    await aquecerSessao({ ...opcoes, alvoMs: 50, intervaloMs: 20 });
    assert.equal(estado.pings, 2);
    assert.ok(estado.logs.includes('Keep-alive recebeu HTTP 503; vou tentar novamente no próximo intervalo.'));
    assert.ok(estado.logs.includes('Keep-alive concluído; sessão ativa.'));
    assert.equal(estado.recuperou, 0, 'um 5xx não é uma sessão expirada');
});

test('C5.4h2: o 5xx começa no 500 (o limite exato conta como erro do servidor)', async () => {
    const { estado, opcoes } = aparelho({ respostas: [{ status: 500, url: 'http://mock/nonio/' }] });
    await aquecerSessao({ ...opcoes, alvoMs: 30, intervaloMs: 20 });
    assert.ok(estado.logs.includes('Keep-alive recebeu HTTP 500; vou tentar novamente no próximo intervalo.'));
    assert.ok(!estado.logs.includes('Keep-alive concluído; sessão ativa.'));
});

test('C5.4h2: um 4xx que não é o login conta como sessão ativa (só o 5xx é aviso)', async () => {
    const { estado, opcoes } = aparelho({ respostas: [{ status: 499, url: 'http://mock/nonio/' }] });
    await aquecerSessao({ ...opcoes, alvoMs: 30, intervaloMs: 20 });
    assert.deepEqual(estado.logs.slice(1), ['Keep-alive concluído; sessão ativa.']);
});

test('C5.4h2: o redirecionamento para o login renova a sessão: vai ao endereço do login e depois recupera', async () => {
    const { estado, opcoes } = aparelho({ respostas: [{ status: 200, url: 'http://mock/nonio/security/login.do?x=1' }] });
    await aquecerSessao({ ...opcoes, alvoMs: 72_000, intervaloMs: 30_000 }); // às 30 s, às 60 s (a 12 s do alvo) e mais nenhuma
    const ida = (/** @type {number} */ timeout) => ({ url: 'http://mock/nonio/security/login.do?x=1', opcoes: { waitUntil: 'domcontentloaded', timeout } });
    assert.deepEqual(estado.navegou, [ida(15_000), ida(12_000)], 'R546: perto da hora só espera o que falta para ela');
    assert.equal(estado.recuperou, 2);
    assert.ok(estado.logs.includes('Keep-alive detetou sessão expirada; a renovar sessão durante o aquecimento.'));
});

test('C5.4h2: só um endereço que termina em /login (ou /login.do) é o login; /loginAjuda não é', async () => {
    for (const url of ['http://mock/login', 'http://mock/login#a', 'http://mock/nonio/Login.do']) {
        const { estado, opcoes } = aparelho({ respostas: [{ status: 200, url }] });
        await aquecerSessao({ ...opcoes, alvoMs: 30, intervaloMs: 20 });
        assert.equal(estado.recuperou, 1, `${url} é o login`);
    }
    for (const url of ['http://mock/nonio/loginAjuda', 'http://mock/nonio/', '']) {
        const { estado, opcoes } = aparelho({ respostas: [{ status: 200, url }] });
        await aquecerSessao({ ...opcoes, alvoMs: 30, intervaloMs: 20 });
        assert.equal(estado.recuperou, 0, `${JSON.stringify(url)} não é o login`);
    }
});

test('C5.4h2: se a renovação da sessão falha, avisa com o motivo e continua no intervalo seguinte', async () => {
    const { estado, opcoes } = aparelho({ respostas: [{ status: 200, url: 'http://mock/login.do' }], recuperarSessao: async () => { throw new Error('credenciais recusadas'); } });
    await aquecerSessao({ ...opcoes, alvoMs: 50, intervaloMs: 20 });
    assert.equal(estado.pings, 2, 'tentou outra vez');
    assert.equal(estado.logs.filter(l => l === 'Keep-alive falhou (credenciais recusadas); vou tentar novamente no próximo intervalo.').length, 2);
});

test('C5.4h2: se a página lança, avisa com o motivo e continua', async () => {
    const { estado, opcoes } = aparelho({ respostas: [new Error('Target closed'), { status: 200, url: 'http://mock/nonio/' }] });
    await aquecerSessao({ ...opcoes, alvoMs: 50, intervaloMs: 20 });
    assert.ok(estado.logs.includes('Keep-alive falhou (Target closed); vou tentar novamente no próximo intervalo.'));
    assert.ok(estado.logs.includes('Keep-alive concluído; sessão ativa.'));
});

test('C5.4h2: sinal já abortado à entrada: só a mensagem inicial, sem esperas nem pedidos', async () => {
    const controlador = new AbortController();
    controlador.abort();
    const { estado, opcoes } = aparelho();
    await aquecerSessao({ ...opcoes, alvoMs: 1000, signal: controlador.signal });
    assert.equal(estado.logs.length, 1);
    assert.deepEqual(estado.esperas, []);
    assert.equal(estado.pings, 0);
});

test('C5.4h2: sinal abortado durante a espera: não faz o pedido e sai', async () => {
    const controlador = new AbortController();
    const { estado, opcoes } = aparelho({ esperarFn: undefined });
    await aquecerSessao({ ...opcoes, alvoMs: 1000, intervaloMs: 20, signal: controlador.signal, esperarFn: async ms => { estado.esperas.push(ms); controlador.abort(); } });
    assert.equal(estado.pings, 0);
    assert.deepEqual(estado.esperas, [20]);
});

test('C5.4h2: sinal abortado durante o pedido que falha: não escreve o aviso de falha e sai', async () => {
    const controlador = new AbortController();
    const { estado, opcoes } = aparelho();
    opcoes.page.evaluate = async () => { estado.pings++; controlador.abort(); throw new Error('interrompido'); };
    await aquecerSessao({ ...opcoes, alvoMs: 1000, intervaloMs: 20, signal: controlador.signal });
    assert.equal(estado.pings, 1);
    assert.equal(estado.logs.length, 1, 'só a mensagem inicial');
});

test('C5.4h2: o alvo chega durante a espera: sai sem fazer o último pedido', async () => {
    const { estado, opcoes } = aparelho();
    await aquecerSessao({ ...opcoes, alvoMs: 100, intervaloMs: 50, esperarFn: async ms => { estado.esperas.push(ms); estado.agora += ms + 1000; } });
    assert.equal(estado.pings, 0);
    assert.equal(estado.esperas.length, 1);
});

test('C5.4h2: o pedido que corre na página usa o cookie da sessão, sem cache, e devolve o estado e o endereço final', async () => {
    const pedidos = [];
    const fetchFalso = mock.method(globalThis, 'fetch', async (/** @type {any} */ url, /** @type {any} */ opcoes) => {
        pedidos.push({ url, credentials: opcoes.credentials, cache: opcoes.cache, temSinal: opcoes.signal instanceof AbortSignal });
        return { status: 302, url: 'http://mock/nonio/seguinte' };
    });
    try {
        const { opcoes } = aparelho();
        opcoes.page.evaluate = async (/** @type {() => Promise<unknown>} */ funcao) => funcao();
        let resultado;
        opcoes.page.evaluate = async funcao => { resultado = await funcao(); return resultado; };
        await aquecerSessao({ ...opcoes, alvoMs: 30, intervaloMs: 20 });
        assert.deepEqual(pedidos, [{ url: '/nonio/', credentials: 'same-origin', cache: 'no-store', temSinal: true }]);
        assert.deepEqual(resultado, { status: 302, url: 'http://mock/nonio/seguinte' });
    } finally { fetchFalso.mock.restore(); }
});

test('C5.4h2: o pedido que corre na página desiste aos 8 s (não fica preso a segurar a sessão)', { timeout: 10000 }, async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const fetchFalso = mock.method(globalThis, 'fetch', (/** @type {any} */ _url, /** @type {any} */ opcoes) =>
        new Promise((_resolve, rejeitar) => opcoes.signal.addEventListener('abort', () => rejeitar(new Error('abortado')))));
    try {
        const { opcoes } = aparelho();
        /** @type {Promise<unknown> | undefined} */
        let corrida;
        opcoes.page.evaluate = async funcao => { corrida = funcao(); return corrida; };
        const pronto = aquecerSessao({ ...opcoes, alvoMs: 30, intervaloMs: 20 });
        // deixa a função da página começar e o pedido ficar pendurado
        for (let i = 0; i < 20; i++) await Promise.resolve();
        mock.timers.tick(7999);
        let rejeitou = false;
        corrida?.catch(() => { rejeitou = true; });
        for (let i = 0; i < 5; i++) await Promise.resolve();
        assert.equal(rejeitou, false, 'aos 7,999 s ainda espera');
        mock.timers.tick(1);
        for (let i = 0; i < 20; i++) await Promise.resolve();
        assert.equal(rejeitou, true, 'aos 8 s o pedido é abortado');
        await pronto;
    } finally {
        fetchFalso.mock.restore();
        mock.timers.reset();
    }
});

// ---------------------------------------------------------------------------------------------------------------------------------
// preflight.js
// ---------------------------------------------------------------------------------------------------------------------------------

const CONFIG = {
    diaExecucao: '2027-02-15', horaExecucao: '11:00:00', timeoutEsperaMinutos: 1, warmupMinutos: 5, keepAliveSegundos: 30, conflitosReserva: 'avisar',
    unidadesCurriculares: [{ nome: 'UC Um', opcoes: ['T1', 'T2'] }, { nome: 'UC Dois', opcoes: ['T3'] }],
    notificacao: { ativa: false, ntfyTopic: 'x', timeoutMs: 1000 }
};
const CREDENCIAIS = { INFORESTUDANTE_USER: 'aluno', INFORESTUDANTE_PASS: 'segredo' };

/** @type {http.Server} */
let servidor;
let base = '';
test.before(async () => {
    servidor = http.createServer((_req, res) => { res.writeHead(200); res.end(); });
    await new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve(undefined)));
    base = `http://127.0.0.1:${/** @type {any} */ (servidor.address()).port}/nonio/`;
});
test.after(() => { servidor?.close(); });

/** Uma pasta temporária com o `config.json` (ou sem ele), e a pasta atual do processo passa a ser essa. */
function pasta(/** @type {any} */ config = CONFIG) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h2-'));
    if (config) fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config));
    return dir;
}

/** Corre `main` na pasta dada, com a consola capturada e o perfil limpo. Devolve o código e as linhas. */
async function correrMain(/** @type {string} */ dir, /** @type {string[]} */ args = [], /** @type {Record<string, string | undefined>} */ env = {}) {
    const antes = process.cwd();
    const perfil = process.env.INFORESTUDANTE_PERFIL;
    const linhas = /** @type {string[]} */ ([]);
    const consola = mock.method(console, 'log', (/** @type {any[]} */ ...a) => { linhas.push(a.join(' ')); });
    delete process.env.INFORESTUDANTE_PERFIL;
    process.chdir(dir);
    try {
        const codigo = await preflight.main(args, { ...CREDENCIAIS, MOCK_BASE_URL: base, ...env });
        return { codigo, linhas, texto: linhas.join('\n') };
    } finally {
        consola.mock.restore();
        process.chdir(antes);
        if (perfil !== undefined) process.env.INFORESTUDANTE_PERFIL = perfil;
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

test('C5.4h2: verificarAmbiente diz se o utilizador e a palavra-passe existem; só espaços é como não ter', () => {
    assert.deepEqual(preflight.verificarAmbiente({ INFORESTUDANTE_USER: 'a', INFORESTUDANTE_PASS: 'b' }), { utilizador: true, password: true });
    assert.deepEqual(preflight.verificarAmbiente({ INFORESTUDANTE_USER: '  ', INFORESTUDANTE_PASS: undefined }), { utilizador: false, password: false });
    assert.deepEqual(preflight.verificarAmbiente({ INFORESTUDANTE_USER: 'a' }), { utilizador: true, password: false });
});

test('C5.4h2: main sem config.json: falha logo, devolve 1 e não passa à verificação seguinte', async () => {
    const { codigo, texto } = await correrMain(pasta(null));
    assert.equal(codigo, 1);
    assert.match(texto, /\[FALHA\] Configuração — Não foi possível ler/);
    assert.doesNotMatch(texto, /Credenciais/);
});

test('C5.4h2: main com tudo em ordem: devolve 0, cada verificação à vista e o login por fazer fica «IGNORADO»', async () => {
    const { codigo, texto } = await correrMain(pasta());
    assert.equal(codigo, 0);
    assert.match(texto, /\[OK\] Configuração — 2 UC\(s\), sem placeholders; ficheiro \.\/config\.json/);
    assert.match(texto, /\[OK\] Credenciais/);
    assert.match(texto, /\[OK\] Espaço em disco — \d+ MB livres; mínimo 100 MB/);
    assert.match(texto, /\[OK\] Relógio do servidor — offset -?[\d.]+ ms/);
    assert.match(texto, /\[IGNORADO\] Login real e turmas — executa com --login/);
    assert.match(texto, /\[IGNORADO\] Notificação ntfy/);
    assert.match(texto, /\[IGNORADO\] Notificação email/);
    assert.match(texto, /Preflight concluído: sem falhas\./);
});

test('C5.4h2: credenciais em falta: FALHA e o código de saída é 1, mas a verificação continua até ao fim', async () => {
    const { codigo, texto } = await correrMain(pasta(), [], { INFORESTUDANTE_USER: '', INFORESTUDANTE_PASS: undefined });
    assert.equal(codigo, 1);
    assert.match(texto, /\[FALHA\] Credenciais/);
    assert.match(texto, /\[OK\] Relógio do servidor/);
    assert.match(texto, /Preflight concluído: 1 falha\(s\)\./);
});

test('C5.4h2: espaço em disco abaixo do mínimo é FALHA; o mínimo vem do ambiente', async () => {
    const { codigo, texto } = await correrMain(pasta(), [], { PREFLIGHT_DISK_MIN_MB: '999999999' });
    assert.equal(codigo, 1);
    assert.match(texto, /\[FALHA\] Espaço em disco — \d+ MB livres; mínimo 999999999 MB/);
});

test('C5.4h2: um valor do mínimo que não é número volta aos 100 MB', async () => {
    const { texto } = await correrMain(pasta(), [], { PREFLIGHT_DISK_MIN_MB: 'muito' });
    assert.match(texto, /mínimo 100 MB/);
});

test('C5.4h2: se não se consegue medir o disco é só AVISO e não chumba o preflight', async () => {
    const falso = mock.method(fs, 'statfsSync', () => { throw new Error('statfs indisponível'); });
    try {
        const { codigo, texto } = await correrMain(pasta());
        assert.equal(codigo, 0);
        assert.match(texto, /\[AVISO\] Espaço em disco — statfs indisponível/);
    } finally { falso.mock.restore(); }
});

test('C5.4h2: relógio do servidor inacessível é AVISO com o motivo e não chumba o preflight', async () => {
    const morto = http.createServer();
    await new Promise(resolve => morto.listen(0, '127.0.0.1', () => resolve(undefined)));
    const porta = /** @type {any} */ (morto.address()).port;
    await new Promise(resolve => morto.close(() => resolve(undefined)));
    const { codigo, texto } = await correrMain(pasta(), [], { MOCK_BASE_URL: `http://127.0.0.1:${porta}/nonio/` });
    assert.equal(codigo, 0);
    assert.match(texto, /\[AVISO\] Relógio do servidor — /);
});

test('C5.4h2: com o email ativo e sem chave, main falha e devolve 1 (os canais de alerta entram no resultado)', async () => {
    const config = { ...CONFIG, notificacao: { ativa: true, ntfyTopic: 'x', timeoutMs: 1000, email: { ativo: true, para: 'a@exemplo.pt', de: 'b@exemplo.pt' } } };
    const { codigo, texto } = await correrMain(pasta(config), [], { INFORESTUDANTE_EMAIL_API_KEY: undefined });
    assert.equal(codigo, 1);
    assert.match(texto, /\[FALHA\] Notificação email — o email está ativo mas falta INFORESTUDANTE_EMAIL_API_KEY no \.env/);
    assert.match(texto, /\[IGNORADO\] Notificação ntfy — executa com --ntfy/);
});

// --- --login: o Chromium, o login e a lista são falsos; o que se prova é a lógica do preflight à volta deles ---

const playwright = require('playwright');
const login = require('../src/login');
const nucleo = require('../src/nucleo');

/**
 * Substitui o Chromium e o que `testarLoginReal` chama. `situacao`: quais turmas existem, em que UC a página não abre,
 * se a página começa no login, e o que a lista mostra.
 * @param {{ urlInicial?: string, ucSemPagina?: string[], turmasQueExistem?: string[], naLista?: (uc: any) => Promise<any>, falhaNaLista?: boolean }} situacao
 */
function falsos({ urlInicial = 'http://mock/nonio/', ucSemPagina = [], turmasQueExistem = ['T1', 'T2', 'T3'], naLista = async () => '1/2', falhaNaLista = false } = {}) {
    const registo = { newContext: /** @type {any[]} */ ([]), loginCom: /** @type {any[]} */ ([]), fechado: 0, lancado: 0, entrouEm: /** @type {string[]} */ ([]) };
    const page = { url: () => urlInicial };
    const context = { newPage: async () => page };
    const browser = {
        newContext: async (/** @type {any} */ opcoes) => { registo.newContext.push(opcoes); return context; },
        close: async () => { registo.fechado++; }
    };
    const todos = [
        mock.method(playwright.chromium, 'launch', async () => { registo.lancado++; return browser; }),
        mock.method(login, 'loginAutomatico', async (/** @type {any} */ _p, /** @type {any} */ u, /** @type {any} */ s) => { registo.loginCom.push([u, s]); }),
        mock.method(login, 'irParaListaDeInscricoes', async () => {}),
        mock.method(nucleo, 'navegarComRetries', async () => {}),
        mock.method(nucleo, 'garantirNaListaDeInscricoes', async () => {}),
        mock.method(nucleo, 'turmasNaLista', async (/** @type {any} */ _p, /** @type {any} */ uc) => { if (falhaNaLista) throw new Error('lista ilegível'); return naLista(uc); }),
        mock.method(nucleo, 'entrarNaPaginaDaUC', async (/** @type {any} */ _p, /** @type {any} */ uc) => { registo.entrouEm.push(uc.nome); return !ucSemPagina.includes(uc.nome); }),
        mock.method(nucleo, 'linhasDaTurma', async (/** @type {any} */ _p, /** @type {string} */ codigo) => (turmasQueExistem.includes(codigo) ? [{}] : []))
    ];
    return { registo, restaurar: () => todos.forEach(m => m.mock.restore()) };
}

test('C5.4h2: --login sem credenciais: FALHA com o que preencher e nem abre o browser', async () => {
    const f = falsos();
    try {
        const { codigo, texto } = await correrMain(pasta(), ['--login'], { INFORESTUDANTE_USER: undefined, INFORESTUDANTE_PASS: undefined });
        assert.equal(codigo, 1);
        assert.match(texto, /\[FALHA\] Login real e turmas — preenche INFORESTUDANTE_USER e INFORESTUDANTE_PASS/);
        assert.equal(f.registo.lancado, 0);
    } finally { f.restaurar(); }
});

test('C5.4h2: --login com tudo encontrado: OK, mostra a coluna «Turmas» de cada UC e fecha o browser', async () => {
    const f = falsos({ naLista: async uc => (uc.nome === 'UC Um' ? 'T1' : null) });
    try {
        const { codigo, texto } = await correrMain(pasta(), ['--login']);
        assert.equal(codigo, 0);
        assert.match(texto, /\[OK\] Login real e turmas — login, UCs e códigos encontrados/);
        assert.match(texto, /UC Um: coluna "Turmas" da lista = "T1"/);
        assert.match(texto, /UC Dois: coluna "Turmas" da lista = não consegui ler/, 'uma lista sem valor (null) também é «não consegui ler»');
        assert.deepEqual(f.registo.entrouEm, ['UC Um', 'UC Dois']);
        assert.equal(f.registo.fechado, 1);
        assert.deepEqual(f.registo.loginCom, [], 'a página já não estava no login');
        assert.deepEqual(f.registo.newContext, [undefined], 'sem auth.json, contexto limpo');
    } finally { f.restaurar(); }
});

test('C5.4h2: --login com sessão guardada: abre o contexto com o auth.json; se a página cai no login, entra com as credenciais', async () => {
    const f = falsos({ urlInicial: 'http://mock/nonio/security/Login.do' });
    const dir = pasta();
    fs.writeFileSync(path.join(dir, 'auth.json'), '{}');
    try {
        const { codigo } = await correrMain(dir, ['--login']);
        assert.equal(codigo, 0);
        assert.deepEqual(f.registo.newContext, [{ storageState: 'auth.json' }]);
        assert.deepEqual(f.registo.loginCom, [['aluno', 'segredo']]);
    } finally { f.restaurar(); }
});

test('C5.4h2: --login com uma UC sem página e uma turma em falta: FALHA a dizer quais (pela ordem das UCs), e continua nas outras UCs', async () => {
    const f = falsos({ ucSemPagina: ['UC Dois'], turmasQueExistem: ['T1'] });
    try {
        const { codigo, texto } = await correrMain(pasta(), ['--login']);
        assert.equal(codigo, 1);
        assert.match(texto, /\[FALHA\] Login real e turmas — não encontradas: UC Um: turma T2; UC UC Dois/);
        assert.doesNotMatch(texto, /UC Um: turma T1/, 'a turma que existe não é apontada');
        assert.deepEqual(f.registo.entrouEm, ['UC Um', 'UC Dois']);
        assert.equal(f.registo.fechado, 1);
    } finally { f.restaurar(); }
});

test('C5.4h2: --login com a lista ilegível: escreve «não consegui ler» e não deita abaixo a verificação', async () => {
    const f = falsos({ falhaNaLista: true });
    try {
        const { codigo, texto } = await correrMain(pasta(), ['--login']);
        assert.equal(codigo, 0);
        assert.match(texto, /UC Um: coluna "Turmas" da lista = não consegui ler/);
    } finally { f.restaurar(); }
});

test('C5.4h2: --login que rebenta a meio: FALHA com o motivo e o browser fecha na mesma', async () => {
    const f = falsos();
    const rebenta = mock.method(nucleo, 'entrarNaPaginaDaUC', async () => { throw new Error('a página não abriu'); });
    try {
        const { codigo, texto } = await correrMain(pasta(), ['--login']);
        assert.equal(codigo, 1);
        assert.match(texto, /\[FALHA\] Login real e turmas — a página não abriu/);
        assert.equal(f.registo.fechado, 1, 'o browser nunca fica aberto');
    } finally { rebenta.mock.restore(); f.restaurar(); }
});

// --- o ficheiro corrido como programa (`node src/preflight.js`): o bloco do fim ---

function correrPrograma(/** @type {string} */ dir, /** @type {Record<string, string>} */ env = {}) {
    return new Promise(resolve => {
        const filho = spawn(process.execPath, [path.join(RAIZ, 'src', 'preflight.js')], {
            cwd: dir,
            env: { ...process.env, ...CREDENCIAIS, MOCK_BASE_URL: base, INFORESTUDANTE_PERFIL: '', AGENDADOR_LOCK_PATH: '', SESSAO_LOCK_PATH: '', SESSAO_TOKEN: '', ...env }
        });
        let saida = '';
        filho.stdout.on('data', d => { saida += d; });
        filho.stderr.on('data', d => { saida += d; });
        filho.on('close', codigo => resolve({ codigo, saida }));
    });
}

test('C5.4h2: corrido como programa com tudo em ordem: sai com 0 e liberta a sessão da conta', { timeout: 60000 }, async () => {
    const dir = pasta();
    try {
        const r = await correrPrograma(dir);
        assert.equal(r.codigo, 0, r.saida);
        assert.match(r.saida, /Preflight concluído: sem falhas\./);
        assert.equal(fs.existsSync(path.join(dir, 'sessao.lock')), false, 'a sessão fica libertada à saída');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('C5.4h2: corrido como programa com uma falha: sai com 1', { timeout: 60000 }, async () => {
    const dir = pasta();
    try {
        const r = await correrPrograma(dir, { INFORESTUDANTE_USER: '' });
        assert.equal(r.codigo, 1, r.saida);
        assert.match(r.saida, /\[FALHA\] Credenciais/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('C5.4h2: corrido como programa sem config.json: sai com 1 a dizer porquê', { timeout: 60000 }, async () => {
    const dir = pasta(null);
    try {
        const r = await correrPrograma(dir);
        assert.equal(r.codigo, 1, r.saida);
        assert.match(r.saida, /\[FALHA\] Configuração/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('C5.4h2: corrido como programa com o agendador vivo: recusa (regra 5), sai com 1 e não verifica nada', { timeout: 60000 }, async () => {
    const dir = pasta();
    try {
        const dono = { pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'de-outro' };
        fs.writeFileSync(path.join(dir, 'agendador.lock'), `${JSON.stringify(dono)}\n`, { mode: 0o600 });
        const r = await correrPrograma(dir);
        assert.equal(r.codigo, 1, r.saida);
        assert.match(r.saida, /Erro: O agendador está em execução/);
        assert.doesNotMatch(r.saida, /Configuração/);
        assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'agendador.lock'), 'utf8')).token, 'de-outro', 'o lock do outro fica como estava');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
