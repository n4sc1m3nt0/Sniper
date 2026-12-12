'use strict';
// C5.4h3a (AN-M3, auditoria da R369): os ramos de `src/vigia.js` (18 % de ramos medidos na auditoria). Só testes: nenhum código do produto muda.
// `vigiar` corre em processo, sem rede nem browser: o Chromium, o login, a navegação e a leitura da disponibilidade são falsos (`vigia.js`
// desestrutura-os ao carregar, por isso trocam-se nos módulos ANTES de o carregar). O relógio do ciclo é o `Date` simulado do `mock.timers`,
// avançado pela própria leitura, para as rondas do ciclo serem exatas. O bloco de linha de comandos corre como programa, numa pasta temporária.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { mock } = require('node:test');

const RAIZ = path.join(__dirname, '..');

/** @type {any} */
const falsos = {};
function reiniciar() {
    Object.assign(falsos, {
        recusar: () => {},
        navegar: async () => {},
        login: async () => {},
        irParaLista: async () => {},
        garantir: async () => {},
        entrar: async () => true,
        consultar: async () => [],
        limitar: (/** @type {number} */ s) => s
    });
}
reiniciar();

const lock = require('../src/lock');
const loginModulo = require('../src/login');
const nucleo = require('../src/nucleo');
const core = require('../src/vigiaCore');
lock.recusarSeAgendadorAtivo = (/** @type {any[]} */ ...a) => falsos.recusar(...a);
loginModulo.loginAutomatico = (/** @type {any[]} */ ...a) => falsos.login(...a);
loginModulo.irParaListaDeInscricoes = (/** @type {any[]} */ ...a) => falsos.irParaLista(...a);
nucleo.navegarComRetries = (/** @type {any[]} */ ...a) => falsos.navegar(...a);
nucleo.garantirNaListaDeInscricoes = (/** @type {any[]} */ ...a) => falsos.garantir(...a);
nucleo.entrarNaPaginaDaUC = (/** @type {any[]} */ ...a) => falsos.entrar(...a);
core.consultarDisponibilidade = (/** @type {any[]} */ ...a) => falsos.consultar(...a);
core.limitarIntervaloSegundos = (/** @type {any} */ s) => falsos.limitar(s);
const playwright = require('playwright');
const { vigiar } = require('../src/vigia');

const CONFIG = {
    diaExecucao: '2027-02-15', horaExecucao: '11:00:00', timeoutEsperaMinutos: 1, warmupMinutos: 5, keepAliveSegundos: 30, conflitosReserva: 'avisar',
    unidadesCurriculares: [{ nome: 'UC Um', opcoes: ['T1', 'T2'] }, { nome: 'UC Dois', opcoes: ['T3'] }],
    notificacao: { ativa: false, ntfyTopic: 'x', timeoutMs: 1000 }
};
const AMBIENTE = ['INFORESTUDANTE_USER', 'INFORESTUDANTE_PASS', 'MOCK_BASE_URL', 'HEADLESS'];

/**
 * Corre `vigiar` numa pasta temporária (com `config.json`, e `auth.json` se pedido) com o Chromium falso. Devolve o que se viu.
 * @param {{ opcoes?: any, env?: Record<string, string | undefined>, auth?: boolean, urlDaPagina?: string, config?: any }} [pedido]
 */
async function correr({ opcoes = { umaVez: true }, env = {}, auth = false, urlDaPagina = 'http://mock/nonio/', config = CONFIG } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h3a-'));
    if (config) fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config));
    if (auth) fs.writeFileSync(path.join(dir, 'auth.json'), '{}');
    const antes = process.cwd();
    const guardado = Object.fromEntries(AMBIENTE.map(k => [k, process.env[k]]));
    const perfil = process.env.INFORESTUDANTE_PERFIL;
    delete process.env.INFORESTUDANTE_PERFIL;
    for (const k of AMBIENTE) delete process.env[k];
    Object.assign(process.env, { INFORESTUDANTE_USER: 'aluno', INFORESTUDANTE_PASS: 'segredo' });
    for (const [k, v] of Object.entries(env)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    const visto = { lancado: /** @type {any[]} */ ([]), contextos: /** @type {any[]} */ ([]), fechado: 0, saida: /** @type {string[]} */ ([]), avisos: /** @type {any[]} */ ([]) };
    const page = { url: () => urlDaPagina };
    const browser = {
        newContext: async (/** @type {any} */ o) => { visto.contextos.push(o); return { newPage: async () => page }; },
        close: async () => { visto.fechado++; }
    };
    const lancar = mock.method(playwright.chromium, 'launch', async (/** @type {any} */ o) => { visto.lancado.push(o); return browser; });
    process.chdir(dir);
    try {
        let erro;
        try {
            await vigiar(opcoes, { saida: m => visto.saida.push(m), avisar: (c, t, corpo) => { visto.avisos.push([t, corpo]); } });
        } catch (e) { erro = e; }
        return { ...visto, erro: /** @type {Error | undefined} */ (erro), texto: visto.saida.join('\n') };
    } finally {
        lancar.mock.restore();
        process.chdir(antes);
        for (const k of AMBIENTE) { if (guardado[k] === undefined) delete process.env[k]; else process.env[k] = guardado[k]; }
        if (perfil !== undefined) process.env.INFORESTUDANTE_PERFIL = perfil;
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

test.beforeEach(() => reiniciar());

test('C5.4h3a: com o agendador vivo, o vigia recusa antes de tocar em qualquer coisa', async () => {
    falsos.recusar = () => { throw new Error('O agendador está em execução (PID 1)'); };
    const r = await correr();
    assert.match(String(r.erro?.message), /agendador está em execução/);
    assert.equal(r.lancado.length, 0, 'nem abre o browser');
});

test('C5.4h3a: sem ser «uma vez», a duração tem de ser um número positivo de minutos', async () => {
    for (const duracaoMinutos of [0, -5, NaN, Infinity]) {
        const r = await correr({ opcoes: { duracaoMinutos } });
        assert.match(String(r.erro?.message), /A duração do modo vigia tem de ser um número positivo de minutos\./, `duração ${duracaoMinutos}`);
        assert.equal(r.lancado.length, 0);
    }
});

test('C5.4h3a: com «uma vez» a duração não conta (0 é aceite)', async () => {
    const r = await correr({ opcoes: { umaVez: true, duracaoMinutos: 0 } });
    assert.equal(r.erro, undefined);
    assert.match(r.texto, /Modo vigia terminado\./);
});

test('C5.4h3a: sem credenciais no ambiente recusa e não abre o browser (falta o utilizador ou a palavra-passe)', async () => {
    for (const env of [{ INFORESTUDANTE_USER: undefined }, { INFORESTUDANTE_PASS: undefined }, { INFORESTUDANTE_USER: '' }]) {
        const r = await correr({ env });
        assert.match(String(r.erro?.message), /Preenche as credenciais no \.env/);
        assert.equal(r.lancado.length, 0);
    }
});

test('C5.4h3a: sem config.json recusa com o motivo, antes de abrir o browser', async () => {
    const r = await correr({ config: null });
    assert.match(String(r.erro?.message), /Não foi possível ler/);
    assert.equal(r.lancado.length, 0);
});

test('C5.4h3a: o browser abre sem janela, a não ser que HEADLESS=false', async () => {
    assert.deepEqual((await correr()).lancado, [{ headless: true }]);
    assert.deepEqual((await correr({ env: { HEADLESS: 'false' } })).lancado, [{ headless: false }]);
    assert.deepEqual((await correr({ env: { HEADLESS: 'true' } })).lancado, [{ headless: true }]);
});

test('C5.4h3a: usa o endereço do mock se houver MOCK_BASE_URL, senão o do site; entra com a sessão guardada se existir', async () => {
    /** @type {string[]} */
    const urls = [];
    falsos.navegar = async (/** @type {any} */ _p, /** @type {string} */ url) => { urls.push(url); };
    const a = await correr({ env: { MOCK_BASE_URL: 'http://127.0.0.1:9' }, auth: true });
    const b = await correr();
    assert.deepEqual(urls, ['http://127.0.0.1:9/nonio/', 'https://inforestudante.uc.pt/nonio/']);
    assert.deepEqual(a.contextos, [{ storageState: 'auth.json' }]);
    assert.deepEqual(b.contextos, [undefined], 'sem auth.json, contexto limpo');
});

test('C5.4h3a: só faz login se a página caiu no login, e com as credenciais do ambiente', async () => {
    /** @type {any[]} */
    const entradas = [];
    falsos.login = async (/** @type {any} */ _p, /** @type {string} */ u, /** @type {string} */ s) => { entradas.push([u, s]); };
    await correr({ urlDaPagina: 'http://mock/nonio/security/LOGIN.do' });
    assert.deepEqual(entradas, [['aluno', 'segredo']]);
    entradas.length = 0;
    await correr({ urlDaPagina: 'http://mock/nonio/' });
    assert.deepEqual(entradas, [], 'já com sessão: não faz login');
});

test('C5.4h3a: o browser fecha sempre, mesmo quando a navegação rebenta', async () => {
    falsos.navegar = async () => { throw new Error('rede em baixo'); };
    const r = await correr();
    assert.match(String(r.erro?.message), /rede em baixo/);
    assert.equal(r.fechado, 1);
});

test('C5.4h3a: «uma vez»: uma só leitura por UC, avisa só das turmas com vaga e diz que não inscreve', async () => {
    /** @type {string[]} */
    const lidas = [];
    falsos.consultar = async (/** @type {any} */ _p, /** @type {any} */ uc) => { lidas.push(uc.nome); return uc.nome === 'UC Um' ? ['T2'] : []; };
    const r = await correr();
    assert.deepEqual(lidas, ['UC Um', 'UC Dois']);
    assert.match(r.texto, /Modo vigia iniciado; intervalo 60 s; não submete inscrições\./);
    assert.match(r.texto, /\[UC Um\] Vaga disponível em T2\./);
    assert.doesNotMatch(r.texto, /UC Dois\] Vaga/);
    assert.deepEqual(r.avisos, [['Vaga disponível: UC Um', 'A turma T2 está disponível. O modo vigia não submete a inscrição.']]);
    assert.match(r.texto, /Modo vigia terminado\. Nenhuma inscrição foi submetida\./);
    assert.equal(r.fechado, 1);
});

test('C5.4h3a: uma UC que não se encontra é dita e salta-se, sem ler a disponibilidade', async () => {
    /** @type {string[]} */
    const lidas = [];
    falsos.entrar = async (/** @type {any} */ _p, /** @type {any} */ uc) => uc.nome !== 'UC Um';
    falsos.consultar = async (/** @type {any} */ _p, /** @type {any} */ uc) => { lidas.push(uc.nome); return []; };
    const r = await correr();
    assert.match(r.texto, /\[UC Um\] UC não encontrada nesta verificação\./);
    assert.deepEqual(lidas, ['UC Dois']);
});

test('C5.4h3a: o intervalo é o limitado (mínimo de 30 s) e é o que se escreve', async () => {
    const r = await correr({ opcoes: { umaVez: true, intervaloSegundos: 5 }, env: {} });
    falsos.limitar = core.limitarIntervaloSegundos;
    assert.match(r.texto, /intervalo 5 s/, 'aqui o falso devolve o valor tal como veio');
    falsos.limitar = () => 45;
    assert.match((await correr()).texto, /intervalo 45 s/);
});

test('C5.4h3a: o ciclo repete até ao limite; avisa quando a vaga abre, não repete enquanto está aberta e volta a avisar se fechar e reabrir', { timeout: 20000 }, async () => {
    mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    try {
        const sequencia = [['T1'], ['T1'], [], ['T1']];
        let leituras = 0;
        falsos.limitar = () => 0.01; // 10 ms reais de espera entre rondas
        falsos.consultar = async (/** @type {any} */ _p, /** @type {any} */ uc) => {
            if (uc.nome !== 'UC Um') return [];
            const r = sequencia[Math.min(leituras, sequencia.length - 1)];
            leituras++;
            mock.timers.tick(30_000); // cada leitura gasta 30 s do relógio simulado
            return r;
        };
        const r = await correr({ opcoes: { duracaoMinutos: 2, intervaloSegundos: 1 } });
        assert.equal(r.erro, undefined);
        assert.equal(leituras, 4, '2 min a 30 s por ronda: quatro rondas e termina');
        assert.equal(r.texto.split('\n').filter(l => l === '[UC Um] Vaga disponível em T1.').length, 3, 'diz a vaga em cada ronda em que existe');
        assert.equal(r.avisos.length, 2, 'avisa na 1.ª e na 4.ª; na 2.ª já estava aberta; na 3.ª fechou');
        assert.match(r.texto, /Modo vigia terminado\./);
        assert.equal(r.fechado, 1);
    } finally { mock.timers.reset(); }
});

test('C5.4h3a: o ciclo para logo que o limite passa, sem esperar mais uma ronda', { timeout: 20000 }, async () => {
    mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    try {
        let leituras = 0;
        falsos.limitar = () => 0.01;
        falsos.consultar = async () => { leituras++; mock.timers.tick(10 * 60_000); return []; };
        const r = await correr({ opcoes: { duracaoMinutos: 1 } });
        assert.equal(r.erro, undefined);
        assert.equal(leituras, 2, 'as duas UCs da primeira ronda; a segunda ronda já não começa');
    } finally { mock.timers.reset(); }
});

// --- o ficheiro corrido como programa (`node src/vigia.js ...`): o bloco do fim e as opções da linha de comandos ---

/** @param {string[]} args @param {Record<string, string>} [env] @param {(dir: string) => void} [preparar] */
function correrPrograma(args, env = {}, preparar = () => {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h3a-cli-'));
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(CONFIG));
    preparar(dir);
    return new Promise(resolve => {
        const filho = spawn(process.execPath, [path.join(RAIZ, 'src', 'vigia.js'), ...args], {
            cwd: dir,
            env: { ...process.env, INFORESTUDANTE_USER: 'aluno', INFORESTUDANTE_PASS: 'segredo', INFORESTUDANTE_PERFIL: '', AGENDADOR_LOCK_PATH: '', SESSAO_LOCK_PATH: '', SESSAO_TOKEN: '', ...env }
        });
        let saida = '';
        filho.stdout.on('data', d => { saida += d; });
        filho.stderr.on('data', d => { saida += d; });
        filho.on('close', codigo => { fs.rmSync(dir, { recursive: true, force: true }); resolve({ codigo, saida }); });
    });
}

test('C5.4h3a: corrido como programa, uma duração inválida sai com 1 e diz «Erro no modo vigia»', { timeout: 60000 }, async () => {
    for (const valor of ['0', 'abc', '-3']) {
        const r = /** @type {any} */ (await correrPrograma(['--duracao-minutos', valor]));
        assert.equal(r.codigo, 1, r.saida);
        assert.match(r.saida, /Erro no modo vigia: A duração do modo vigia tem de ser um número positivo de minutos\./, `valor ${valor}`);
    }
});

test('C5.4h3a: corrido como programa, a duração por omissão é válida (chega às credenciais) e «--uma-vez» dispensa a duração', { timeout: 60000 }, async () => {
    const semCredenciais = { INFORESTUDANTE_USER: '', INFORESTUDANTE_PASS: '' };
    const a = /** @type {any} */ (await correrPrograma([], semCredenciais));
    assert.equal(a.codigo, 1, a.saida);
    assert.match(a.saida, /Erro no modo vigia: Preenche as credenciais/, 'passou a validação da duração por omissão');
    const b = /** @type {any} */ (await correrPrograma(['--uma-vez', '--duracao-minutos', '0'], semCredenciais));
    assert.match(b.saida, /Erro no modo vigia: Preenche as credenciais/, 'com --uma-vez a duração 0 não chumba');
});

test('C5.4h3a: corrido como programa com o agendador vivo, recusa com o motivo e sai com 1', { timeout: 60000 }, async () => {
    const r = /** @type {any} */ (await correrPrograma([], {}, dir => {
        const dono = { pid: process.pid, iniciadoEm: new Date().toISOString(), token: 'de-outro' };
        fs.writeFileSync(path.join(dir, 'agendador.lock'), `${JSON.stringify(dono)}\n`, { mode: 0o600 });
    }));
    assert.equal(r.codigo, 1, r.saida);
    assert.match(r.saida, /Erro no modo vigia: O agendador está em execução/);
});
