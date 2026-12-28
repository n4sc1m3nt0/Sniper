'use strict';
// R546 (D470, D472): as peças com que o `inscrever` recupera sozinho, uma a uma e com dublês: o limite de tempo, o navegador que se reabre, o ciclo de rondas, o
// aquecimento, a evidência que não impede o clique e a página que se classifica pelas caixas. Nada aqui abre um browser nem sai desta máquina.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r546-pecas-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
const login = /** @type {any} */ (require('../src/login'));
const { classificarEstadoPagina, garantirNaListaDeInscricoes } = nucleo;
/** @type {any} */
const falsos = {};
const reiniciar = () => Object.assign(falsos, {
    garantir: async () => {}, entrar: async () => true, estadoDaPagina: async () => 'inscricoes_abertas', naLista: async () => '', login: async () => {}, logins: 0, capturas: 0
});
reiniciar();
nucleo.garantirNaListaDeInscricoes = (/** @type {any[]} */ ...a) => falsos.garantir(...a);
nucleo.entrarNaPaginaDaUC = (/** @type {any[]} */ ...a) => falsos.entrar(...a);
nucleo.classificarEstadoPagina = (/** @type {any[]} */ ...a) => falsos.estadoDaPagina(...a);
nucleo.turmasNaLista = (/** @type {any[]} */ ...a) => falsos.naLista(...a);
nucleo.guardarScreenshot = async () => { falsos.capturas++; };
login.loginAutomatico = async (/** @type {any[]} */ ...a) => { falsos.logins++; return falsos.login(...a); };
login.irParaListaDeInscricoes = async () => {};

const { criarCiclo } = require('../src/cicloDeInscricao');
const { comLimite, comVigia, ficouPreso } = require('../src/limite');
const { criarNavegador, paginaMorta } = require('../src/navegador');
const { aquecerSessao } = require('../src/warmup');
const { criarEvidenciaGravacao } = require('../src/evidencia');
const { decidirRespostaDoGravar } = require('../src/respostaDoGravar');
const { executarInscricao, lerOuRecomecarEstado } = require('../src/inscrever');

const nunca = () => new Promise(() => {});
const LISTA = 'https://exemplo.invalid/nonio/lista.do';
const LOGIN = 'https://exemplo.invalid/nonio/security/login.do';
/** @param {string} [url] */
const pagina = (url = LISTA) => {
    /** @type {Record<string, Function[]>} */
    const ouvintes = {};
    return { endereco: url, url() { return this.endereco; }, on: (/** @type {string} */ e, /** @type {Function} */ f) => { (ouvintes[e] ||= []).push(f); }, emitir: (/** @type {string} */ e) => ouvintes[e]?.forEach(f => f()) };
};
const recusado = () => Object.assign(new Error('O site não aceitou o login'), { code: 'LOGIN_RECUSADO' });

/** @param {any} [extra] */
function montar(extra = {}) {
    /** @type {string[]} */ const linhas = [];
    /** @type {string[]} */ const executadas = [];
    /** @type {string[]} */ const alertas = [];
    /** @type {any[]} */ const ciclos = [];
    const processar = criarCiclo({
        executarInscricao: async (_p, uc, _log, _config, ciclo) => { executadas.push(uc.nome); ciclos.push({ ...ciclo }); return { uc: uc.nome, turma: 'TP1', sucesso: true, simulado: true }; },
        fecharResultado: () => {}, fecharSemSucesso: () => {}, alertarUmaVez: async chave => { alertas.push(chave); }, ...extra
    });
    const correr = (/** @type {any} */ page, /** @type {string[]} */ nomes, /** @type {any} */ opcoes = {}) => processar(page, nomes.map(nome => ({ nome, opcoes: ['TP1'] })), {
        log: l => { linhas.push(l); }, timeoutEsperaMs: 4000, credenciais: { utilizador: 'x', password: 'x' }, estadoExecucao: { versao: 1, atualizadoEm: null, ucs: {} }, ...opcoes
    });
    return { correr, linhas, executadas, alertas, ciclos };
}

// ---------- o limite de tempo ----------

test('comLimite: devolve o que a promessa der, e larga-a passado o tempo, dizendo o que era', async () => {
    assert.equal(await comLimite(Promise.resolve(7), 1000, 'x'), 7);
    await assert.rejects(comLimite(Promise.reject(new Error('da promessa')), 1000, 'x'), /da promessa/);
    const erro = await comLimite(nunca(), 20, 'ler a lista').catch(e => e);
    assert.match(erro.message, /ler a lista: tempo limite/);
    assert.equal(ficouPreso(erro), true);
    assert.equal(ficouPreso(new Error('outro')), false);
    assert.equal(ficouPreso(undefined), false);
});

test('comVigia: enquanto há sinais de vida espera; em silêncio, larga', async () => {
    let sinal = Date.now();
    const vida = setInterval(() => { sinal = Date.now(); }, 10);
    assert.equal(await comVigia(new Promise(r => setTimeout(() => r('acabou'), 200)), { paradoMs: 100, ultimoSinal: () => sinal, oque: 'x', cadaMs: 5 }), 'acabou');
    clearInterval(vida);
    const erro = await comVigia(nunca(), { paradoMs: 40, ultimoSinal: () => sinal, oque: 'x', cadaMs: 5 }).catch(e => e);
    assert.equal(ficouPreso(erro), true);
});

// ---------- o navegador ----------

/** @param {any} [opcoes] */
function navegadorFalso({ falhas = 0, fecharPagina = async () => {}, fecharBrowser = async () => {} } = {}) {
    const feitos = { lancados: 0, contextos: 0, fechados: 0 };
    /** @type {any[]} */ const abertas = [];
    /** @type {string[]} */ const linhas = [];
    /** @type {any} */ let ultimo;
    const navegador = criarNavegador({
        lancar: async () => {
            feitos.lancados++;
            let ligado = true;
            ultimo = { isConnected: () => ligado, morrer: () => { ligado = false; }, close: async () => { feitos.fechados++; await fecharBrowser(); ligado = false; } };
            return ultimo;
        },
        abrirContexto: async () => {
            feitos.contextos++;
            return { route: async () => {}, newPage: async () => { if (falhas-- > 0) throw new Error('não abriu'); let fechada = false; const p = { isClosed: () => fechada, close: async () => { await fecharPagina(); fechada = true; } }; return p; } };
        },
        aoAbrir: p => { abertas.push(p); }, baseUrl: 'https://exemplo.invalid', log: l => { linhas.push(l); }, fecharEmMs: 30
    });
    return { navegador, feitos, abertas, linhas, browser: () => ultimo };
}

test('navegador: uma página de cada vez; a antiga fecha antes de abrir a nova, no mesmo browser', async () => {
    const { navegador, feitos, abertas } = navegadorFalso();
    const a = await navegador.abrir();
    const b = await navegador.abrir();
    assert.notEqual(a, b);
    assert.equal(a.isClosed(), true);
    assert.deepEqual(feitos, { lancados: 1, contextos: 1, fechados: 0 });
    assert.deepEqual(abertas, [a, b], 'cada página nova volta a ligar as medições');
});

test('navegador: com o browser morto, ou uma página que não fecha, lança outro browser', async () => {
    const morto = navegadorFalso();
    await morto.navegador.abrir();
    morto.browser().morrer();
    await morto.navegador.abrir();
    assert.equal(morto.feitos.lancados, 2);

    const teimosa = navegadorFalso({ fecharPagina: nunca });
    await teimosa.navegador.abrir();
    await teimosa.navegador.abrir();
    assert.equal(teimosa.feitos.lancados, 2, 'nunca duas abas na mesma sessão');
    assert.equal(teimosa.feitos.fechados, 1);
});

test('navegador: se a página não abre, tenta uma vez com um browser novo; depois diz o erro', async () => {
    const uma = navegadorFalso({ falhas: 1 });
    await uma.navegador.abrir();
    assert.equal(uma.feitos.lancados, 2);
    const duas = navegadorFalso({ falhas: 2 });
    await assert.rejects(duas.navegador.abrir(), /não abriu/);
    assert.equal(duas.feitos.lancados, 2);
});

test('navegador: um browser que não fecha não prende o fim', async () => {
    const { navegador, linhas } = navegadorFalso({ fecharBrowser: nunca });
    await navegador.abrir();
    await navegador.fechar();
    assert.ok(linhas.some(l => /Erro ao fechar o browser/.test(l)));
});

test('paginaMorta: conhece a página fechada, o separador que rebentou e o browser que caiu, e mais nada', () => {
    assert.equal(paginaMorta({ isClosed: () => true }), true);
    assert.equal(paginaMorta({ isClosed: () => { throw new Error('x'); } }), true);
    assert.equal(paginaMorta({ isClosed: () => false }, new Error('Target page, context or browser has been closed')), true);
    assert.equal(paginaMorta({}, new Error('page.goto: Page crashed')), true);
    assert.equal(paginaMorta({}, new Error('Timeout 20000ms exceeded')), false);
    assert.equal(paginaMorta({}), false);
});

// ---------- o ciclo ----------

test('ciclo: um passo que não responde larga-se e abre-se outra página, sem perder tempo a fotografá-la', async () => {
    reiniciar();
    let vezes = 0;
    falsos.entrar = async () => { if (vezes++ === 0) await nunca(); return true; };
    const { correr, executadas, linhas } = montar();
    const nova = pagina();
    let reabriu = 0;
    const r = await correr(pagina(), ['UC A'], { paradoMs: 60, reabrir: async () => { reabriu++; return nova; } });
    assert.equal(r[0].sucesso, true, linhas.join('\n'));
    assert.equal(reabriu, 1);
    assert.deepEqual(executadas, ['UC A']);
    assert.equal(falsos.capturas, 0);
});

test('ciclo: um passo demorado que dá sinais de vida não se larga', async () => {
    reiniciar();
    const page = pagina();
    falsos.entrar = async () => { for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 20)); page.emitir('requestfinished'); } return true; };
    let reabriu = 0;
    const r = await montar().correr(page, ['UC A'], { paradoMs: 100, reabrir: async () => { reabriu++; return pagina(); } });
    assert.equal(r[0].sucesso, true);
    assert.equal(reabriu, 0);
});

test('ciclo: uma página que não respondeu a tempo troca-se; um erro qualquer não', async () => {
    for (const [erro, esperado] of /** @type {[Error, number][]} */ ([[Object.assign(new Error('Timeout 20000ms exceeded'), { name: 'TimeoutError' }), 1], [new Error('outra coisa'), 0]])) {
        reiniciar();
        let vezes = 0;
        falsos.entrar = async () => { if (vezes++ === 0) throw erro; return true; };
        let reabriu = 0;
        const r = await montar().correr(pagina(), ['UC A'], { reabrir: async () => { reabriu++; return pagina(); }, timeoutEsperaMs: 8000 });
        assert.equal(r[0].sucesso, true);
        assert.equal(reabriu, esperado, erro.message);
        assert.equal(falsos.capturas, 1);
    }
});

test('ciclo: se o browser não reabre, tenta outra vez; à 5.ª seguida desiste, para o agendador lançar um processo novo', async () => {
    reiniciar();
    falsos.entrar = async () => { throw new Error('Target page, context or browser has been closed'); };
    let tentativas = 0;
    const { correr } = montar();
    await assert.rejects(correr(pagina(), ['UC A'], { timeoutEsperaMs: 30_000, reabrir: async () => { tentativas++; throw new Error('sem browser'); } }), /sem browser/);
    assert.equal(tentativas, 5);
});

test('ciclo: a primeira ida à lista que falha não acaba com tudo quando há como reabrir', async () => {
    reiniciar();
    let vezes = 0;
    falsos.garantir = async () => { if (vezes++ === 0) throw new Error('a lista não abriu'); };
    const r = await montar().correr(pagina(), ['UC A'], { reabrir: async () => pagina() });
    assert.equal(r[0].sucesso, true);
    vezes = 0;
    await assert.rejects(montar().correr(pagina(), ['UC A']), /a lista não abriu/);
});

test('ciclo: a sessão que acaba a caminho da lista renova-se no mesmo passo, e guarda-se', async () => {
    reiniciar();
    const page = pagina();
    let vezes = 0;
    falsos.garantir = async () => { if (vezes++ === 1) { page.endereco = LOGIN; throw new Error('sessão expirada'); } };
    falsos.login = async () => { page.endereco = LISTA; };
    let guardadas = 0;
    const { correr, linhas } = montar();
    const r = await correr(page, ['UC A'], { aposLogin: async () => { guardadas++; throw new Error('disco cheio'); } });
    assert.equal(r[0].sucesso, true);
    assert.equal(falsos.logins, 1);
    assert.equal(guardadas, 1);
    assert.ok(!linhas.some(l => /ERRO/.test(l)), 'não custou uma ronda');
    assert.ok(linhas.some(l => /guardar a sessão nova: disco cheio/.test(l)));
});

test('ciclo: login recusado sem nunca ter entrado: à 2.ª pára tudo; já tendo entrado, espera cada vez mais e avisa uma vez', async () => {
    reiniciar();
    falsos.login = async () => { throw recusado(); };
    const nunca1 = montar();
    await assert.rejects(nunca1.correr(pagina(LOGIN), ['UC A'], { esperasDoLoginMs: [30, 30], reabrir: async () => pagina(LOGIN) }), /não aceitou o login/);
    assert.equal(falsos.logins, 2);

    reiniciar();
    const page = pagina(LOGIN);
    const instantes = /** @type {number[]} */ ([]);
    falsos.login = async () => { instantes.push(Date.now()); if (falsos.logins < 3) throw recusado(); page.endereco = LISTA; };
    const { correr, alertas, linhas } = montar();
    const r = await correr(page, ['UC A'], { loginAceite: true, esperasDoLoginMs: [100, 300], reabrir: async () => page, timeoutEsperaMs: 9000 });
    assert.equal(r[0].sucesso, true, linhas.join('\n'));
    assert.ok(instantes[1] - instantes[0] >= 95, 'a 1.ª espera');
    assert.ok(instantes[2] - instantes[1] >= 295, 'a 2.ª, mais comprida');
    assert.deepEqual([...new Set(alertas)], ['login-recusado']);
});

test('ciclo: a espera pelo login acaba com o fim da janela, sem o repetir', async () => {
    reiniciar();
    falsos.login = async () => { throw recusado(); };
    const inicio = Date.now();
    const r = await montar().correr(pagina(LOGIN), ['UC A'], { loginAceite: true, esperasDoLoginMs: [60_000], reabrir: async () => pagina(LOGIN), timeoutEsperaMs: 400 });
    assert.equal(r[0].sucesso, false);
    assert.equal(falsos.logins, 1);
    assert.ok(Date.now() - inicio < 3000);
});

test('ciclo: uma UC que abre a meio da volta faz recomeçar pelas primeiras, uma só vez', async () => {
    reiniciar();
    /** @type {string[]} */ const ordem = [];
    let abriu = false;
    let atual = '';
    falsos.entrar = async (/** @type {any} */ _p, /** @type {any} */ uc) => { atual = uc.nome; ordem.push(uc.nome); return true; };
    falsos.estadoDaPagina = async () => { if (atual === 'UC B') abriu = true; return abriu ? 'inscricoes_abertas' : 'inscricoes_fechadas'; };
    const r = await montar().correr(pagina(), ['UC A', 'UC B', 'UC C']);
    assert.equal(r.every((/** @type {any} */ x) => x.sucesso), true);
    assert.deepEqual(ordem, ['UC A', 'UC B', 'UC A', 'UC C'], 'a A, mais importante, antes da C');

    // a A continua fechada e a B aberta mas sem vaga: a C não pode ficar à espera delas
    falsos.estadoDaPagina = async () => (atual === 'UC A' ? 'inscricoes_fechadas' : 'inscricoes_abertas');
    const { correr } = montar({ executarInscricao: async (/** @type {any} */ _p, /** @type {any} */ uc) => ({ uc: uc.nome, turma: null, sucesso: uc.nome === 'UC C', motivo: 'sem vaga' }) });
    const s = await correr(pagina(), ['UC A', 'UC B', 'UC C'], { timeoutEsperaMs: 1200 });
    assert.deepEqual(s.filter((/** @type {any} */ x) => x.sucesso).map((/** @type {any} */ x) => x.uc), ['UC C']);
});

test('ciclo: o que a lista mostra desta UC vai com ela para a gravação; se não se ler, vai sem nada', async () => {
    reiniciar();
    falsos.naLista = async (/** @type {any} */ _p, /** @type {any} */ uc) => { if (uc.nome === 'UC B') throw new Error('x'); return uc.nome === 'UC A' ? 'TP2' : null; };
    const { correr, ciclos } = montar();
    await correr(pagina(), ['UC A', 'UC B', 'UC C'], { leituraObrigatoria: true });
    assert.deepEqual(ciclos.map(c => c.listaDaRonda), [{ uc: 'UC A', texto: 'TP2' }, null, null]);
    assert.equal(ciclos[0].leituraObrigatoria, true);
});

test('ciclo: uma UC dada por inscrita que a lista não mostra avisa-se, sem lhe mexer', async () => {
    reiniciar();
    falsos.naLista = async (/** @type {any} */ _p, /** @type {any} */ uc) => (uc.nome === 'UC A' ? '' : 'PL9 TP1');
    const { correr, alertas, executadas, linhas } = montar();
    const confirmada = (/** @type {string} */ uc, /** @type {any} */ x) => ({ uc, fase: 'confirmada', sucesso: true, ...x });
    const r = await correr(pagina(), ['UC A', 'UC B'], { estadoExecucao: { versao: 1, atualizadoEm: null, ucs: { 'UC A': confirmada('UC A', { turma: 'TP3' }), 'UC B': confirmada('UC B', { turma: 'PL9 e TP1' }) } } });
    assert.equal(r.length, 2);
    assert.deepEqual(alertas, ['confirmada-UC A']);
    assert.deepEqual(executadas, []);
    assert.ok(linhas.some(l => /TP3.*nenhuma turma/.test(l)));
});

test('ciclo: os conflitos de horário veem-se no fim, e um erro aí não estraga o resultado', async () => {
    reiniciar();
    /** @type {string[]} */ const ordem = [];
    const { correr, linhas } = montar({
        executarInscricao: async (/** @type {any} */ _p, /** @type {any} */ uc, /** @type {any} */ _l, /** @type {any} */ _c, /** @type {any} */ ciclo) => { (ciclo.conflitosPorVer ||= []).push({ uc }); return { uc: uc.nome, turma: 'TP2', sucesso: true }; },
        fecharResultado: (/** @type {any} */ _c, /** @type {any} */ r) => { ordem.push(r.uc); },
        verConflitosNoFim: async () => { ordem.push('conflitos'); throw new Error('o horário não abriu'); }
    });
    const r = await correr(pagina(), ['UC A', 'UC B']);
    assert.deepEqual(ordem, ['UC A', 'UC B', 'conflitos']);
    assert.equal(r.length, 2);
    assert.ok(linhas.some(l => /o horário não abriu/.test(l)));
});

// ---------- o que decide depois do «Gravar» ----------

test('decidirRespostaDoGravar: a sessão que acabou é incerta; a vaga com várias turmas repete-se até 3 recusas; o conflito só pára com várias', () => {
    assert.equal(decidirRespostaDoGravar('sessao_expirada', { varias: false }).acao, 'incerta');
    assert.equal(decidirRespostaDoGravar('sessao_expirada', { varias: true }).acao, 'incerta');
    assert.deepEqual([0, 1, 2, 3].map(recusas => decidirRespostaDoGravar('vaga_esgotada', { varias: true, recusas }).acao), ['repetir', 'repetir', 'parar', 'parar']);
    assert.equal(decidirRespostaDoGravar('vaga_esgotada', { varias: false }).acao, 'proxima-opcao');
    assert.equal(decidirRespostaDoGravar('conflito_horario', { varias: false }).acao, 'proxima-opcao');
    assert.equal(decidirRespostaDoGravar('conflito_horario', { varias: true }).acao, 'parar');
});

test('com o estado perdido, não se grava uma UC sem ler o que a lista mostra dela, por mais vezes que falhe', async () => {
    reiniciar();
    falsos.naLista = async () => null;
    const ciclo = { estado: { versao: 1, atualizadoEm: null, ucs: {} }, persistir: false, leituraObrigatoria: true };
    for (let i = 0; i < 4; i++) {
        const r = await executarInscricao(pagina(), { nome: 'UC A', opcoes: ['TP1'] }, () => {}, {}, /** @type {any} */ (ciclo));
        assert.equal(r.sucesso, false);
        assert.match(String(r.motivo), /sem ela nada se grava/);
    }
    // e nem duas leituras falhadas de antes, quando ainda não era obrigatória, a deixam passar
    const depois = { estado: { versao: 1, atualizadoEm: null, ucs: {} }, persistir: false, leituraObrigatoria: new Set(['UC A']), leiturasPrimeira: new Map([['UC A', { lida: false, falhas: 2 }]]) };
    assert.match(String((await executarInscricao(pagina(), { nome: 'UC A', opcoes: ['TP1'] }, () => {}, {}, /** @type {any} */ (depois))).motivo), /sem ela nada se grava/);
});

test('um estado.json estragado guarda-se ao lado e começa-se de novo; um bom lê-se como sempre', () => {
    /** @type {string[]} */ const linhas = [];
    const log = (/** @type {any[]} */ ...a) => { linhas.push(a.join(' ')); };
    fs.writeFileSync('estado.json', '{"ucs": {"UC');
    const r = lerOuRecomecarEstado(log);
    assert.equal(r.perdido, true);
    assert.deepEqual(r.estado.ucs, {});
    assert.equal(fs.existsSync('estado.json'), false);
    const guardado = fs.readdirSync('.').find(f => f.startsWith('estado.json.corrompido-'));
    assert.equal(fs.readFileSync(String(guardado), 'utf8'), '{"ucs": {"UC');
    assert.ok(linhas[0].includes(String(guardado)));
    fs.writeFileSync('estado.json', JSON.stringify({ versao: 1, ucs: {} }));
    assert.equal(lerOuRecomecarEstado(log).perdido, false);
    fs.rmSync('estado.json');
});

// ---------- o aquecimento ----------

/** @param {any} opcoes */
async function aquecer(opcoes, { alvoMs = 100_000, intervaloMs = 30_000 } = {}) {
    let agora = 0;
    /** @type {string[]} */ const linhas = [];
    await aquecerSessao({ alvoMs, intervaloMs, agora: () => agora, esperarFn: async ms => { agora += ms; }, log: l => { linhas.push(l); }, limiteMs: 20, ...opcoes });
    return linhas;
}

test('aquecimento: uma página presa ou morta abre-se outra vez e o keep-alive continua na nova', async () => {
    for (const estragada of [{ evaluate: nunca }, { evaluate: async () => { throw new Error('Target page, context or browser has been closed'); } }]) {
        let naNova = 0;
        let reabriu = 0;
        const linhas = await aquecer({ page: estragada, reabrir: async () => { if (++reabriu === 1) throw new Error('ainda não'); return { evaluate: async () => { naNova++; return { status: 200, url: '/nonio/' }; } }; } }, { alvoMs: 130_000 });
        assert.equal(reabriu, 2, linhas.join('\n'));
        assert.equal(naNova, 2);
        assert.ok(linhas.some(l => /Ainda não foi possível reabrir \(ainda não\)/.test(l)));
    }
});

test('aquecimento: sem `reabrir`, ou com um erro passageiro, tenta no intervalo seguinte com a mesma página', async () => {
    let vezes = 0;
    const page = { evaluate: async () => { vezes++; throw new Error('fetch failed'); } };
    await aquecer({ page, reabrir: async () => { throw new Error('não era preciso'); } });
    assert.equal(vezes, 3);
    assert.ok((await aquecer({ page: { evaluate: nunca } })).some(l => /Keep-alive falhou/.test(l)));
});

test('aquecimento: nos últimos 10 s já não se mexe na sessão', async () => {
    let vezes = 0;
    await aquecer({ page: { evaluate: async () => { vezes++; return { status: 200, url: '/' }; } } }, { alvoMs: 65_000 });
    assert.equal(vezes, 1, 'aos 30 s sim; aos 60 s, a 5 s da hora, não');
});

// ---------- a evidência e a página ----------

test('a evidência que falha não impede o «Gravar»: fica o que se conseguiu e o porquê', async () => {
    const semImagem = { on() {}, off() {}, url: () => LISTA, content: async () => '<p>olá</p>', screenshot: async () => { throw new Error('as letras não chegaram\n    detalhe'); } };
    const e = criarEvidenciaGravacao(/** @type {any} */ (semImagem), { uc: 'UC', turmas: ['TP1'], diretorio: path.join(pasta, 'evidencia') });
    await e.antes();
    const r = await e.depois();
    assert.equal(r.depois.screenshot, null);
    assert.match(String(r.antes.html), /\.html$/);
    assert.deepEqual(/** @type {any} */ (r.depois).falhas, ['a imagem: as letras não chegaram']);

    fs.writeFileSync(path.join(pasta, 'ocupado'), '');
    const semPasta = criarEvidenciaGravacao(/** @type {any} */ (semImagem), { uc: 'UC', turmas: ['TP1'], diretorio: path.join(pasta, 'ocupado', 'dentro') });
    await semPasta.antes();
    assert.equal((await semPasta.depois()).antes.html, null);
});

/** @param {{ url?: string, texto?: string, coluna?: boolean, caixas?: boolean }} p */
const paginaDaUC = ({ url = 'https://exemplo.invalid/nonio/uc.do', texto = '', coluna = false, caixas = false }) => /** @type {any} */ ({
    url: () => url, on() {}, locator: (/** @type {string} */ s) => ({ innerText: async () => texto, count: async () => (s === 'input[name="inscrever"]' && caixas ? 1 : 0) }),
    getByRole: () => ({ count: async () => (coluna ? 1 : 0) })
});

test('a página com as caixas de «Inscrever» está aberta, digam os avisos o que disserem', async () => {
    for (const texto of ['Aviso: manutenção programada no domingo', 'Sala 503', 'Evite múltiplos separadores', 'A sessão terminada noutro sítio']) {
        assert.equal(await classificarEstadoPagina(paginaDaUC({ texto, caixas: true })), 'inscricoes_abertas', texto);
        assert.equal(await classificarEstadoPagina(paginaDaUC({ texto, coluna: true })), 'inscricoes_abertas', texto);
        assert.notEqual(await classificarEstadoPagina(paginaDaUC({ texto })), 'inscricoes_abertas', texto);
    }
    assert.equal(await classificarEstadoPagina(paginaDaUC({ url: LOGIN, caixas: true })), 'sessao_expirada');
});

test('a caminho da lista, a página de login diz-se logo, em vez de esperar pela ligação', async () => {
    const page = /** @type {any} */ ({ url: () => LOGIN, on() {}, goto: async () => ({ status: () => 200 }), getByRole: () => ({ count: async () => 0, or() { return this; }, first() { return this; }, click: async () => { throw new Error('não devia clicar'); } }), locator: () => ({ count: async () => 0 }), waitForLoadState: async () => {} });
    await assert.rejects(garantirNaListaDeInscricoes(page, () => {}), /página de login/);
});
