'use strict';
// R546, a revisão: o que três revisores encontraram na recuperação do `inscrever` antes de ela sair. Tudo com dublês; nada abre um browser nem sai desta máquina.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'r546-revisao-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
fs.writeFileSync('config.json', JSON.stringify({ diaExecucao: '2027-02-15', horaExecucao: '11:00:00', notificacao: { ativa: false, ntfyTopic: 'x' }, unidadesCurriculares: [{ nome: 'UC A', opcoes: ['TP1'] }] }));
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

const nucleo = /** @type {any} */ (require('../src/nucleo'));
/** @type {{ lista: () => any, idasALista: number, marcadas: Set<string>, abre: boolean, cheia: boolean, semCaixa: boolean }} */
const site = { lista: () => '', idasALista: 0, marcadas: new Set(), abre: true, cheia: false, semCaixa: false };
nucleo.garantirNaListaDeInscricoes = async () => { site.idasALista++; };
nucleo.irDeNovoParaALista = async () => { site.idasALista++; };
nucleo.turmasNaLista = async () => site.lista();
nucleo.entrarNaPaginaDaUC = async () => site.abre;
nucleo.guardarScreenshot = async () => {};
nucleo.capturarErroDaPagina = async () => ({ status: 200, mensagens: ['resposta do servidor'], categoria: undefined });
nucleo.linhasDaTurma = async (/** @type {any} */ _p, /** @type {string} */ codigo) => [{
    locator: (/** @type {string} */ s) => ({ count: async () => Number(s.endsWith(':checked') ? site.marcadas.has(codigo) : !site.semCaixa && !site.cheia), first: () => ({ isDisabled: async () => false }) }),
    innerText: async () => (site.cheia ? `${codigo} Sem vagas` : `${codigo} 3 vagas`)
}];
const evidencia = /** @type {any} */ (require('../src/evidencia'));
evidencia.criarEvidenciaGravacao = () => null;
/** @type {string[]} */
const pushes = [];
const notificacoes = /** @type {any} */ (require('../src/notificacoes'));
notificacoes.enviarPush = async (/** @type {any} */ _c, /** @type {string} */ titulo, /** @type {string} */ corpo) => { pushes.push(`${titulo}: ${corpo}`); return true; };

const { criarRotaPorPerfis } = require('../src/inscricaoPorPerfis');
const { criarRotaPorOpcoes } = require('../src/inscricaoPorOpcoes');
const { registarFase } = require('../src/estado');
const { pausaDoArranque } = require('../src/pausaEntreRondas');
const { obterFeedBruto, obterEventos } = require('../src/horarios');
const { criarNavegador } = require('../src/navegador');
const { aquecerSessao } = require('../src/warmup');
const { cacar } = require('../src/cacaAsVagas');
const { executarInscricao, fecharResultado, saltarPorConflito, verConflitosNoFim } = require('../src/inscrever');

const nunca = () => new Promise(() => {});
const pagina = () => /** @type {any} */ ({ url: () => 'https://exemplo.invalid/nonio/uc.do', on() {} });
const cicloCom = (/** @type {any} */ ucs = {}) => /** @type {any} */ ({ estado: { versao: 1, atualizadoEm: null, ucs }, persistir: false });
const herdar = (/** @type {any} */ a) => { const ja = a?.parcial ? a.turmas : a?.jaInscritas; return { ...(ja?.length ? { jaInscritas: ja } : {}) }; };

/** @param {any} extra */
function deps(extra) {
    /** @type {string[]} */
    const gravadas = [];
    /** @type {string[]} */
    let marcadas = [];
    return {
        gravadas,
        deps: {
            dryRun: false, MAX_GRAVACOES_SEM_CONFIRMACAO: 3, MOTIVO_GRAVACOES: (/** @type {number} */ n) => `motivo ${n}`,
            gravacoesSemConfirmacao: (/** @type {any} */ ciclo, /** @type {string} */ nome) => ciclo.estado.ucs[nome]?.gravacoesSemConfirmacao || 0,
            registar: (/** @type {any} */ ciclo, /** @type {string} */ nome, /** @type {any} */ fase, /** @type {any} */ dados) => registarFase(ciclo.estado, nome, fase, dados, { persistir: false }),
            herdar, reentrarNaUC: async () => { marcadas = []; return true; }, saltarPorConflito: async () => false,
            selecionarTurma: async (/** @type {any} */ _p, /** @type {string} */ codigo) => { marcadas.push(codigo); return true; },
            clicarConfirmar: async (/** @type {any} */ _p, /** @type {any} */ _l, /** @type {any} */ antes) => { await antes?.(); gravadas.push(marcadas.join('+')); marcadas = []; return true; },
            confirmarSucesso: async () => true, categoriaDaResposta: () => undefined, alertarUmaVez: async () => {},
            registarRecusaDoServidor: (/** @type {any} */ ciclo, /** @type {any} */ uc, /** @type {any} */ categoria) => registarFase(ciclo.estado, uc.nome, 'pendente', { respostaRejeitada: true, motivo: `recusa ${categoria}` }, { persistir: false }),
            ...extra
        }
    };
}
const fechar = (/** @type {any} */ ciclo, /** @type {any} */ r) => { fecharResultado(ciclo, r); return r; };

// ---------- nunca trocar uma turma já inscrita ----------

const DOIS_TIPOS = { nome: 'UC P', perfis: { TP: ['TP1', 'TP2'], PL: ['PL1'] } };
const EM_PARCIAL = () => cicloCom({ 'UC P': { uc: 'UC P', fase: 'pendente', sucesso: false, parcial: true, turmas: ['TP2'], faltam: ['PL'] } });

test('perfis: uma falha entre marcar e gravar não esquece as turmas já inscritas; a volta seguinte relê a lista e não as troca', async () => {
    Object.assign(site, { lista: () => 'TP2', idasALista: 0, marcadas: new Set(['TP2']) });
    let falhar = true;
    const { deps: d, gravadas } = deps({});
    const clicar = d.clicarConfirmar;
    d.clicarConfirmar = async (/** @type {any[]} */ ...a) => { if (falhar) { falhar = false; throw new Error('Target crashed'); } return /** @type {any} */ (clicar)(...a); };
    const rota = criarRotaPorPerfis(/** @type {any} */ (d));
    const ciclo = EM_PARCIAL();
    await assert.rejects(rota(pagina(), DOIS_TIPOS, () => {}, {}, ciclo), /Target crashed/);
    assert.deepEqual(ciclo.estado.ucs['UC P'].jaInscritas, ['TP2']);
    const r = await rota(pagina(), DOIS_TIPOS, () => {}, {}, ciclo);
    assert.deepEqual(gravadas.map(g => g.split('+').at(-1)), ['PL1']);
    assert.ok(!gravadas[0].includes('TP1'), `gravou ${gravadas}`);
    assert.equal(site.idasALista, 2, 'leu a lista outra vez');
    assert.equal(r.sucesso, true);
    assert.deepEqual(r.turmas, ['TP2', 'PL1']);
});

test('perfis: se o que faltava já aparece na lista, a UC fecha-se como inscrita sem marcar nem gravar nada', async () => {
    Object.assign(site, { lista: () => 'TP2 PL1', marcadas: new Set(['TP2', 'PL1']) });
    const { deps: d, gravadas } = deps({ selecionarTurma: async () => { throw new Error('não devia marcar nada'); } });
    const ciclo = EM_PARCIAL();
    const r = fechar(ciclo, await criarRotaPorPerfis(/** @type {any} */ (d))(pagina(), DOIS_TIPOS, () => {}, {}, ciclo));
    assert.deepEqual([r.fase, r.sucesso, r.reconciliada, r.turmas], ['confirmada', true, true, ['TP2', 'PL1']]);
    assert.deepEqual(gravadas, []);
    assert.equal(ciclo.estado.ucs['UC P'].fase, 'confirmada');
});

test('perfis: as voltas que acabam sem gravar também não esquecem as turmas já inscritas', async () => {
    Object.assign(site, { lista: () => 'TP2', marcadas: new Set(['TP2']) });
    for (const extra of [{ clicarConfirmar: async () => false }, { reentrarNaUC: async () => false }]) {
        const ciclo = EM_PARCIAL();
        fechar(ciclo, await criarRotaPorPerfis(/** @type {any} */ (deps(extra).deps))(pagina(), DOIS_TIPOS, () => {}, {}, ciclo));
        assert.deepEqual(ciclo.estado.ucs['UC P'].jaInscritas, ['TP2'], Object.keys(extra)[0]);
    }
    // o servidor recusa e a UC pára: o que já estava inscrito fica no estado
    const ciclo = EM_PARCIAL();
    fechar(ciclo, await criarRotaPorPerfis(/** @type {any} */ (deps({ categoriaDaResposta: () => 'conflito_horario' }).deps))(pagina(), DOIS_TIPOS, () => {}, {}, ciclo));
    assert.deepEqual(ciclo.estado.ucs['UC P'].jaInscritas, ['TP2']);
});

test('uma UC incerta que não gravou, e em que não se conseguiu reentrar, continua a saber o que já tinha', async () => {
    site.lista = () => 'TP2';
    site.abre = false;
    const ciclo = cicloCom({ 'UC P': { uc: 'UC P', fase: 'incerta', sucesso: false, tentativa: ['PL1'], jaInscritas: ['TP2'] } });
    const semEntrar = await executarInscricao(pagina(), DOIS_TIPOS, () => {}, {}, ciclo);
    site.abre = true;
    fechar(ciclo, semEntrar);
    assert.equal(semEntrar.fase, 'pendente');
    assert.deepEqual(ciclo.estado.ucs['UC P'].jaInscritas, ['TP2']);
    assert.equal(ciclo.estado.ucs['UC P'].tentativa, undefined);
});

test('opções: depois de uma recusa lê-se a lista; se a turma lá está, ficou inscrita e não se grava outra', async () => {
    for (const [categoria, opcoes] of /** @type {[string, string[]][]} */ ([['conflito_horario', ['TP1', 'TP2']], ['vaga_esgotada', ['TP1', 'TP2']], ['conflito_horario', ['TP1']]])) {
        site.lista = () => 'TP1';
        const { deps: d, gravadas } = deps({ categoriaDaResposta: () => categoria });
        const ciclo = cicloCom();
        const r = fechar(ciclo, await criarRotaPorOpcoes(/** @type {any} */ (d))(pagina(), { nome: 'UC A', opcoes }, () => {}, {}, ciclo));
        assert.deepEqual(gravadas, ['TP1'], `${categoria} ${opcoes}`);
        assert.equal(r.sucesso, true);
        assert.equal(r.turma, 'TP1');
        assert.equal(ciclo.estado.ucs['UC A'].fase, 'confirmada');
    }
});

test('opções: se a lista mostra outra turma já inscrita depois da recusa, não se grava por cima dela', async () => {
    for (const [naLista, fase, turma] of [['TP3', 'confirmada', 'TP3'], ['TP9', 'pendente', null]]) {
        site.lista = () => naLista;
        const { deps: d, gravadas } = deps({ categoriaDaResposta: () => 'vaga_esgotada' });
        const ciclo = cicloCom();
        const r = fechar(ciclo, await criarRotaPorOpcoes(/** @type {any} */ (d))(pagina(), { nome: 'UC A', opcoes: ['TP1', 'TP2', 'TP3'] }, () => {}, {}, ciclo));
        assert.deepEqual(gravadas, ['TP1'], String(naLista));
        assert.deepEqual([r.fase, r.turma, r.desistir ?? false], [fase, turma, fase === 'pendente']);
        assert.equal(ciclo.conflitosPorVer?.length ?? 0, fase === 'confirmada' ? 1 : 0);
    }
});

test('opções: com a lista por ler depois de um conflito, não se grava a opção seguinte; exige-se a leitura na volta que vem', async () => {
    site.lista = () => null;
    const { deps: d, gravadas } = deps({ categoriaDaResposta: () => 'conflito_horario' });
    for (const leituraObrigatoria of [undefined, true]) {
        gravadas.length = 0;
        const ciclo = Object.assign(cicloCom(), { leiturasPrimeira: new Map([['UC A', { lida: true, falhas: 0 }]]), leituraObrigatoria });
        const r = await criarRotaPorOpcoes(/** @type {any} */ (d))(pagina(), { nome: 'UC A', opcoes: ['TP1', 'TP2'] }, () => {}, {}, ciclo);
        assert.deepEqual(gravadas, ['TP1']);
        assert.equal(r.fase, 'pendente');
        assert.equal(r.desistir, undefined);
        assert.equal(ciclo.leiturasPrimeira.has('UC A'), false);
        assert.ok(ciclo.leituraObrigatoria === true || ciclo.leituraObrigatoria.has('UC A'));
    }
});

test('opções: se todas chocaram e a lista só se leu na volta seguinte, pára sem gravar mais nada', async () => {
    const { deps: d, gravadas } = deps({ categoriaDaResposta: () => 'conflito_horario' });
    const rota = criarRotaPorOpcoes(/** @type {any} */ (d));
    const ciclo = cicloCom();
    const volta = () => rota(pagina(), { nome: 'UC A', opcoes: ['TP1'] }, () => {}, {}, ciclo);
    site.lista = () => null;
    assert.equal((await volta()).desistir, undefined);
    site.lista = () => '';
    const r = await volta();
    assert.deepEqual([r.desistir, gravadas], [true, ['TP1']]);
});

test('perfis: uma recusa por vaga com o estado perdido (leitura obrigatória para todas) não rebenta', async () => {
    site.lista = () => '';
    const ciclo = Object.assign(cicloCom(), { leituraObrigatoria: true });
    const r = await criarRotaPorPerfis(/** @type {any} */ (deps({ categoriaDaResposta: () => 'vaga_esgotada' }).deps))(pagina(), DOIS_TIPOS, () => {}, {}, ciclo);
    assert.match(r.motivo, /falta de vaga/);
    assert.equal(ciclo.leituraObrigatoria, true);
    const outro = Object.assign(cicloCom(), { leiturasPrimeira: new Map([['UC P', { lida: true, falhas: 0 }]]) });
    await criarRotaPorPerfis(/** @type {any} */ (deps({ categoriaDaResposta: () => 'vaga_esgotada' }).deps))(pagina(), DOIS_TIPOS, () => {}, {}, outro);
    assert.deepEqual([outro.leituraObrigatoria.has('UC P'), outro.leiturasPrimeira.has('UC P')], [true, false], 'sem o estado perdido, passa a obrigatória para esta');
});

// ---------- nunca em ciclo no «Gravar» ----------

test('opções: a turma que chocou não se volta a gravar nas voltas seguintes', async () => {
    site.lista = () => '';
    /** @type {string | undefined} */ let resposta = 'conflito_horario';
    const { deps: d, gravadas } = deps({ categoriaDaResposta: () => { const r = resposta; resposta = 'vaga_esgotada'; return r; } });
    const ciclo = cicloCom();
    for (let i = 0; i < 2; i++) await criarRotaPorOpcoes(/** @type {any} */ (d))(pagina(), { nome: 'UC A', opcoes: ['TP1', 'TP2'] }, () => {}, {}, ciclo);
    assert.deepEqual(gravadas, ['TP1', 'TP2', 'TP2']);
});

test('opções: uma turma recusada 3 vezes por vaga espera cada vez mais antes de se repetir; se encher e reabrir, começa de novo', async t => {
    site.lista = () => '';
    let agora = 1_000_000;
    t.mock.method(Date, 'now', () => agora);
    const { deps: d, gravadas } = deps({ categoriaDaResposta: () => 'vaga_esgotada' });
    const marcar = d.selecionarTurma;
    d.selecionarTurma = async (/** @type {any} */ p, /** @type {string} */ c) => (site.cheia ? false : marcar(p, c));
    const rota = criarRotaPorOpcoes(/** @type {any} */ (d));
    const ciclo = cicloCom();
    const volta = async () => { gravadas.length = 0; const r = await rota(pagina(), { nome: 'UC A', opcoes: ['TP1'] }, () => {}, {}, ciclo); return { vezes: gravadas.length, r }; };
    for (let i = 0; i < 3; i++) assert.equal((await volta()).vezes, 1);
    const parada = await volta();
    assert.equal(parada.vezes, 0, 'à 4.ª espera');
    assert.equal(parada.r.desistir, undefined, 'mas não desiste');
    assert.match(parada.r.motivo, /3 vezes/);
    agora += 21_000;
    assert.equal((await volta()).vezes, 1);
    agora += 21_000;
    assert.equal((await volta()).vezes, 0, 'a espera dobra');
    site.semCaixa = true; // o site mudou o nome da caixa, e só o segundo caminho a acha: não é prova de que encheu
    assert.equal((await volta()).vezes, 0);
    site.semCaixa = false;
    site.cheia = true;
    await volta();
    site.cheia = false;
    assert.equal((await volta()).vezes, 1, 'encheu e reabriu: é outra vaga');
});

// ---------- o tempo, perto da hora ----------

test('pausa do arranque: cresce até 15 s, mas nunca passa por cima da hora H, e aí é de 1 s', () => {
    assert.deepEqual([1, 2, 3, 4, 5, 9].map(tentativa => pausaDoArranque({ tentativa })), [1000, 2000, 4000, 8000, 15_000, 15_000]);
    assert.equal(pausaDoArranque({ tentativa: 9, faltaMs: 300_000 }), 15_000);
    assert.equal(pausaDoArranque({ tentativa: 9, faltaMs: 35_000 }), 6000, 'acorda a 29 s da hora');
    for (const faltaMs of [30_000, 18_000, 0, -59_000]) assert.equal(pausaDoArranque({ tentativa: 9, faltaMs }), 1000, `a ${faltaMs} ms`);
    assert.equal(pausaDoArranque({ tentativa: 9, faltaMs: -61_000 }), 15_000);
});

test('aquecimento: quem reabre fica a saber porquê', async () => {
    let agora = 0;
    /** @type {any} */ let porque;
    await aquecerSessao({ page: { evaluate: nunca }, alvoMs: 65_000, intervaloMs: 30_000, agora: () => agora, esperarFn: async ms => { agora += ms; }, limiteMs: 20, reabrir: async (/** @type {any} */ erro) => { porque = erro; return { evaluate: async () => ({ status: 200, url: '/' }) }; } });
    assert.equal(porque?.code, 'PRESO');
});

test('aquecimento: um pedido que fica sem resposta (o tempo limite do Playwright) também troca a página; outro erro não', async () => {
    for (const [nome, reaberturas] of /** @type {[string, number][]} */ ([['TimeoutError', 1], ['Error', 0]])) {
        let agora = 0;
        let vezes = 0;
        const page = { evaluate: async () => ({ status: 200, url: 'https://exemplo.invalid/nonio/login.do' }), goto: async () => { throw Object.assign(new Error('page.goto: Timeout 5000ms exceeded.'), { name: nome }); } };
        await aquecerSessao({ page, alvoMs: 45_000, intervaloMs: 30_000, agora: () => agora, esperarFn: async ms => { agora += ms; }, recuperarSessao: async () => {}, reabrir: async () => { vezes++; return page; } });
        assert.equal(vezes, reaberturas, nome);
    }
});

test('navegador: dois pedidos ao mesmo tempo não abrem dois browsers, e um browser que chega tarde fecha-se', async () => {
    let lancados = 0;
    let fechados = 0;
    const browser = () => ({ isConnected: () => true, close: async () => { fechados++; } });
    const contexto = () => ({ route: async () => {}, newPage: async () => { let f = false; return { isClosed: () => f, close: async () => { f = true; } }; } });
    const n = criarNavegador({ lancar: async () => { lancados++; await new Promise(r => setTimeout(r, 15)); return browser(); }, abrirContexto: async () => contexto(), baseUrl: 'https://exemplo.invalid' });
    const [a, b] = await Promise.all([n.abrir(), n.abrir()]);
    assert.equal(lancados, 1);
    assert.deepEqual([a.isClosed(), b.isClosed()], [true, false]);

    lancados = 0;
    const lento = criarNavegador({ lancar: async () => { lancados++; await new Promise(r => setTimeout(r, 60)); return browser(); }, abrirContexto: async () => contexto(), baseUrl: 'https://exemplo.invalid', lancarEmMs: 10 });
    await assert.rejects(lento.abrir(), /abrir o browser/);
    await new Promise(r => setTimeout(r, 100));
    assert.equal(fechados, lancados, 'os que chegaram depois do limite não ficam vivos');
});

test('navegador: o que fica preso a abrir ou a cortar os estilos larga-se, e o seguinte não fica à espera dele', async () => {
    /** @type {any[]} */ const paginas = [];
    let lancados = 0;
    let contextoPreso = true;
    const n = criarNavegador({
        lancar: async () => { lancados++; return { isConnected: () => true, close: async () => {} }; },
        abrirContexto: async () => {
            if (contextoPreso) { contextoPreso = false; return nunca(); }
            return { route: () => (paginas.some(p => !p.isClosed()) ? nunca() : Promise.resolve()), newPage: async () => { let f = false; const p = { isClosed: () => f, close: async () => { f = true; } }; paginas.push(p); return p; } };
        },
        baseUrl: 'https://exemplo.invalid', contextoEmMs: 20, cortarEmMs: 20
    });
    const antiga = await n.abrir();
    assert.equal(lancados, 2, 'o browser que não abria o contexto trocou-se');
    await n.semAspetoDeFora(); // a página antiga não responde ao pedido
    const nova = await n.abrir();
    assert.deepEqual([antiga.isClosed(), nova.isClosed(), lancados], [true, false, 2]);
});

// ---------- o horário ----------

const evento = (/** @type {string} */ uc, /** @type {string} */ turma, /** @type {boolean} */ inscrita) => ({ id: uc + turma, title: `${uc}${turma}()`, start: '2027-02-15 09:00', end: '2027-02-15 11:00', description: `${uc} (1)`, text: `<b>Turma:</b> ${turma}<br/>`, className: inscrita ? 'classeHorario2' : '' });

test('com «saltar», uma UC inscrita entretanto conta para o conflito da seguinte: o horário guardado deixa de valer', async () => {
    let feed = [evento('UC B', 'TP2', false)];
    const page = /** @type {any} */ ({ evaluate: async () => feed });
    const saltar = () => saltarPorConflito(page, { nome: 'UC B' }, 'TP2', 1, 'saltar', () => {});
    assert.equal(await saltar(), false);
    feed = [evento('UC B', 'TP2', false), evento('UC A', 'TP1', true)];
    fecharResultado(cicloCom({ 'UC A': { uc: 'UC A', fase: 'gravada', sucesso: false } }), { uc: 'UC A', turma: 'TP1', sucesso: true, fase: 'confirmada' });
    assert.equal(await saltar(), true);
});

test('com «saltar» e o horário sem resposta, espera-se uma vez por UC e não uma vez por opção', async t => {
    let agora = 5_000_000;
    t.mock.method(Date, 'now', () => agora);
    let pedidos = 0;
    let demora = 20_000;
    const page = /** @type {any} */ ({ evaluate: async () => { pedidos++; agora += demora; throw new Error('sem resposta'); } });
    const saltar = (/** @type {string} */ turma, nome = 'UC H') => saltarPorConflito(page, { nome }, turma, 1, 'saltar', () => {});
    assert.deepEqual([await saltar('TP2'), await saltar('TP3'), await saltar('TP4')], [true, true, true], 'sem o horário, salta por segurança');
    assert.equal(pedidos, 1);
    await saltar('TP2', 'UC I');
    assert.equal(pedidos, 2, 'cada UC tem a sua vez');
    agora += 31_000;
    await saltar('TP2');
    assert.equal(pedidos, 3, 'e volta a tentar passado meio minuto');
    demora = 40; // um erro que vem logo não custa tempo: não se guarda, para a ronda seguinte não perder as reservas por um 503 passageiro
    for (let i = 0; i < 3; i++) await saltar('TP2', 'UC J');
    assert.equal(pedidos, 6);
});

test('o horário: por omissão espera-se com folga (o iA e as verificações não têm pressa); quem tem pressa di-lo', async () => {
    /** @type {any[]} */
    const pedidos = [];
    const page = /** @type {any} */ ({ evaluate: async (/** @type {any} */ _f, /** @type {any} */ arg) => { pedidos.push(arg); return []; } });
    await obterFeedBruto(page);
    await obterEventos(page, 24, { blocoMs: 6000 });
    await saltarPorConflito(page, { nome: 'UC S' }, 'TP2', 1, 'saltar', () => {});
    await saltarPorConflito(page, { nome: 'UC V' }, 'TP2', 1, 'avisar', () => {});
    assert.deepEqual(pedidos.map(p => p.blocoMs), [30_000, 6000, 20_000, 6000]);
    assert.ok(pedidos.every(p => p.semanas === 24));
});

test('o horário: os blocos pedem-se ao mesmo tempo, juntam-se pela ordem, e um que falhe diz porquê', async t => {
    /** @type {string[]} */ const urls = [];
    /** @type {(url: string) => any} */ let responder = () => [];
    t.mock.method(globalThis, 'fetch', async (/** @type {string} */ url, /** @type {any} */ o) => { urls.push(url); assert.ok(o.signal instanceof AbortSignal); await new Promise(r => setImmediate(r)); return responder(url); });
    const page = /** @type {any} */ ({ evaluate: (/** @type {any} */ f, /** @type {any} */ arg) => f(arg) });
    const ok = (/** @type {any} */ dados) => ({ ok: true, json: async () => dados });
    const inicio = (/** @type {string} */ url) => Number(new URL(url, 'https://exemplo.invalid').searchParams.get('start'));
    responder = url => (urls.indexOf(url) === 1 ? ok({ erro: 'não é uma lista' }) : ok([urls.indexOf(url)]));
    assert.deepEqual(await obterFeedBruto(page, 20), [0, 2, 3]);
    assert.equal(urls.length, 4, '20 semanas são 4 blocos de até 6');
    assert.deepEqual(urls.map(inicio), [...urls.map(inicio)].sort((a, b) => a - b));
    assert.equal(new Date(inicio(urls[0])).getDay(), 1, 'começa na segunda-feira');
    responder = () => ({ ok: false, status: 503 });
    await assert.rejects(obterFeedBruto(page, 6), /HTTP 503 no feed de horários/);
});

test('os conflitos vistos em alturas diferentes avisam cada um; o mesmo, uma vez só', async () => {
    const page = /** @type {any} */ ({ ...pagina(), evaluate: async () => [...['UC C', 'UC D', 'UC E', 'UC F', 'UC G', 'UC K'].map(n => evento(n, 'TP2', false)), evento('UC Z', 'TP1', true)] });
    const ver = (/** @type {string} */ nome, /** @type {any} */ registo = { fase: 'confirmada', turma: 'TP2' }) => verConflitosNoFim(page, Object.assign(cicloCom({ [nome]: { uc: nome, ...registo } }), { conflitosPorVer: [{ uc: { nome }, codigoTurma: 'TP2', indiceOpcao: 1 }] }), {}, () => {});
    for (const nome of ['UC C', 'UC D', 'UC C']) await ver(nome);
    await new Promise(r => setImmediate(r));
    assert.equal(pushes.filter(p => /conflito de horário/.test(p)).length, 2, pushes.join('\n'));
    pushes.length = 0;
    for (const registo of [{ fase: 'confirmada', turma: 'TP3' }, { fase: 'incerta', tentativa: ['TP2'] }, { fase: 'falhada', turma: 'TP2' }]) await ver('UC E', registo);
    assert.deepEqual(pushes, [], 'só se avisa da turma em que ficaste');
    await ver('UC F', { fase: 'pendente', simulado: true, turma: 'PL1 e TP2' });
    await ver('UC G', { fase: 'pendente', parcial: true, turmas: ['TP2'] });
    await ver('UC K', { fase: 'falhada', jaInscritas: ['TP2'], motivo: 'nenhuma turma disponível do tipo PL' }); // ficou a meio até ao fim da janela
    await new Promise(r => setImmediate(r));
    assert.match(pushes[0], /Em simulação: ficarias/);
    assert.match(pushes[1], /: Ficaste/);
    assert.match(pushes[2] ?? '', /: Ficaste[^]*UC K/);
});

// ---------- a caça ----------

test('a caça conta as recusas mesmo quando o site cai logo a seguir; o que falha antes do «Gravar» não conta', async () => {
    for (const [recusou, esperadas] of /** @type {[boolean, number][]} */ ([[true, 3], [false, 12]])) {
        let relogio = 0;
        let cliques = 0;
        let fechados = 0;
        /** @type {any} */ let registo;
        /** @type {string[]} */ const avisos = [];
        await cacar({
            ucs: [{ nome: 'UC A', opcoes: ['TP1'] }], registoDe: () => registo, inscreverSozinho: true, simular: false, intervaloMs: 60_000, duracaoMs: 12 * 15 * 60_000, log: () => {}, avisar: titulo => { avisos.push(titulo); },
            agora: () => relogio, dormir: async ms => { relogio += ms; if (cliques >= 11) relogio = Infinity; },
            abrir: async () => /** @type {any} */ ({ lerLista: async () => new Map([['UC A', '']]), vagasDe: async () => ['TP1'], inscrever: async () => { cliques++; registo = { uc: 'UC A', fase: 'pendente', motivo: 'caça às vagas' }; throw Object.assign(new Error('HTTP 503'), recusou ? { depoisDaRecusa: true } : {}); }, confirmar: () => {}, fechar: async () => { fechados++; } })
        });
        assert.equal(cliques, esperadas, String(recusou));
        assert.ok(fechados >= cliques, `o erro sobe, e a volta seguinte abre outro browser: ${fechados}`);
        assert.equal(avisos.filter(a => /Vaga por apanhar/.test(a)).length, recusou ? 1 : 0, avisos.join(' '));
    }
});

test('a caça avisa da vaga apanhada antes de ir ver os conflitos de horário', async () => {
    /** @type {string[]} */
    const ordem = [];
    const uc = { nome: 'UC A', opcoes: ['TP1'] };
    await cacar({
        ucs: [uc], registoDe: () => undefined, inscreverSozinho: true, simular: true, intervaloMs: 1000, duracaoMs: 1000, umaVez: true, log: () => {}, avisar: titulo => { ordem.push(titulo); },
        abrir: async () => /** @type {any} */ ({ lerLista: async () => new Map([['UC A', '']]), vagasDe: async () => ['TP1'], inscrever: async () => ({ sucesso: true, turma: 'TP1', simulado: true }), verConflitos: async () => { ordem.push('conflitos'); }, confirmar: () => {}, fechar: async () => {} })
    });
    assert.deepEqual(ordem, ['Vaga apanhada: UC A', 'conflitos']);
});
