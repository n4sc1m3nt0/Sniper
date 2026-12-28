'use strict';
// C5.4h3b (AN-M3, auditoria da R369): os ramos de `src/inscrever.js` (77 % das linhas e 76 % dos ramos medidos). Só testes: nenhum código do produto muda.
// Duas partes. (1) Em processo, com uma página falsa e o `nucleo`, o `horarios` e as notificações substituídos ANTES de carregar o módulo (ele
// desestrutura-os ao carregar): a escolha da turma, as reconciliações com a lista, o clique em «Gravar» e a confirmação. O módulo carrega-se duas
// vezes, com `DRY_RUN=true` e com `DRY_RUN=false` (a constante lê-se ao carregar); com `false` só há páginas falsas, nunca o site real (regra 1).
// (2) `main` e o bloco da linha de comandos não se exportam, por isso o ficheiro corre como programa, numa pasta temporária, com um ficheiro de
// pré-carga que troca o Chromium, o login, o aquecimento, o ciclo e as notificações por dublês que anotam o que viram. A pré-carga falha à partida
// se não conseguir trocar alguma coisa, e o filho não tem browser instalado nem URL alcançável: não há como tocar no site real.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
const { SEM_IMAGENS } = require('../src/navegador');
const CONFIG = {
    diaExecucao: '2027-02-15', horaExecucao: '11:00:00', timeoutEsperaMinutos: 1, warmupMinutos: 5, keepAliveSegundos: 30, conflitosReserva: 'avisar',
    unidadesCurriculares: [{ nome: 'UC Um', opcoes: ['T1', 'T2'] }, { nome: 'UC Dois', opcoes: ['T3'] }],
    notificacao: { ativa: false, ntfyTopic: 'x', timeoutMs: 1000 }
};

const cwdAntes = process.cwd();
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h3b-'));
process.chdir(pasta);
process.env.ESTADO_PATH = path.join(pasta, 'estado.json');
process.env.DRY_RUN = 'true';
fs.writeFileSync('config.json', JSON.stringify(CONFIG));
test.after(() => { process.chdir(cwdAntes); fs.rmSync(pasta, { recursive: true, force: true }); });

/** @type {any} */
const falsos = {};
function reiniciar() {
    Object.assign(falsos, {
        naLista: async () => '', entrar: async () => true, linhas: async () => [], garantir: async () => {},
        eventos: async () => [], eventoInscrito: () => false,
        html: /** @type {string[]} */ ([]), pushes: /** @type {any[][]} */ ([]), cliques: /** @type {string[]} */ ([]), erroDoPush: null
    });
}
reiniciar();

const nucleo = /** @type {any} */ (require('../src/nucleo'));
const horarios = /** @type {any} */ (require('../src/horarios'));
const notificacoes = /** @type {any} */ (require('../src/notificacoes'));
const evidencia = /** @type {any} */ (require('../src/evidencia'));
const estadoHttp = require('../src/estadoHttp');
nucleo.garantirNaListaDeInscricoes = (/** @type {any[]} */ ...a) => falsos.garantir(...a);
nucleo.entrarNaPaginaDaUC = (/** @type {any[]} */ ...a) => falsos.entrar(...a);
nucleo.turmasNaLista = (/** @type {any[]} */ ...a) => falsos.naLista(...a);
nucleo.linhasDaTurma = (/** @type {any[]} */ ...a) => falsos.linhas(...a);
nucleo.guardarHtml = async (/** @type {any} */ _p, /** @type {string} */ nome) => { falsos.html.push(nome); };
nucleo.guardarScreenshot = async () => {};
nucleo.capturarErroDaPagina = async () => ({ status: 200, mensagens: ['mensagem da página'] });
horarios.obterEventos = (/** @type {any[]} */ ...a) => falsos.eventos(...a);
horarios.confirmarEventoInscrito = (/** @type {any[]} */ ...a) => falsos.eventoInscrito(...a);
notificacoes.enviarPush = async (/** @type {any} */ _c, /** @type {string} */ titulo, /** @type {string} */ corpo) => {
    if (falsos.erroDoPush) throw falsos.erroDoPush;
    falsos.pushes.push([titulo, corpo]);
};
evidencia.criarEvidenciaGravacao = () => null;

/** @param {string} valor `DRY_RUN` com que o módulo se carrega (a constante lê-se ao carregar) */
function carregar(valor) {
    const antes = process.env.DRY_RUN;
    process.env.DRY_RUN = valor;
    delete require.cache[require.resolve('../src/inscrever')];
    try { return require('../src/inscrever'); } finally { process.env.DRY_RUN = antes; }
}
const dry = carregar('true');
const real = carregar('false');

const botao = { or() { return botao; }, first() { return botao; }, scrollIntoViewIfNeeded: async () => {}, count: async () => 1, click: async () => {} };
const PAGINA = { locator: () => botao, getByRole: () => botao, url: () => 'http://falso/uc', waitForLoadState: async () => {} };
const UC = { nome: 'UC A', opcoes: ['TP1'] };
const UC_PERFIS = { nome: 'UC A', perfis: { TP: ['TP1'], PL: ['PL9'] }, opcoes: ['TP1', 'PL9'] };

/** Ciclo em memória; com `lida`, a leitura da lista antes da 1.ª gravação já foi feita (isola a escolha da turma). */
/** @param {any} [registo] @param {boolean} [lida] */
function ciclo(registo, lida = true) {
    /** @type {any} */
    const c = { estado: { versao: 1, atualizadoEm: null, ucs: registo ? { 'UC A': registo } : {} }, persistir: false };
    if (lida) c.leiturasPrimeira = new Map([['UC A', { lida: true, falhas: 0 }]]);
    return c;
}
/** @param {any} [uc] @param {any} [c] @param {any} [modulo] */
async function correr(uc = UC, c = ciclo(), modulo = dry) {
    /** @type {string[]} */
    const logs = [];
    const r = await modulo.executarInscricao(PAGINA, uc, (/** @type {string} */ m) => logs.push(m), {}, c);
    return { r, logs, texto: logs.join('\n'), c };
}

/** Uma linha de turma falsa. `marcada: 'erro'` faz o `isChecked` falhar. */
function linha({ caixas = 1, texto = 'Sem vagas', desativada = false, marcada = /** @type {any} */ (true), checkFalha = false, marcadas = 1, innerFalha = false } = {}) {
    const caixa = {
        isDisabled: async () => desativada,
        check: async () => { if (checkFalha) throw new Error('check falhou'); falsos.cliques.push('check'); },
        click: async () => { falsos.cliques.push('click'); },
        isChecked: async () => { if (marcada === 'erro') throw new Error('isChecked falhou'); return marcada; }
    };
    return {
        innerText: async () => { if (innerFalha) throw new Error('sem texto'); return texto; },
        locator: (/** @type {string} */ sel) => {
            if (sel.startsWith('xpath=')) return { locator: () => ({ count: async () => marcadas }) };
            return { count: async () => caixas, first: () => caixa };
        }
    };
}

test.beforeEach(() => reiniciar());

// ---- escolha da turma (`selecionarTurma`, por `executarInscricao`) ----

test('C5.4h3b: turma sem linha na página: regista, guarda o HTML e não grava', async () => {
    falsos.linhas = async () => [];
    const { r, texto } = await correr();
    assert.match(texto, /Turma "TP1" não encontrada na página/);
    assert.deepEqual(falsos.html, ['sem-linha-TP1']);
    assert.equal(r.sucesso, false);
});

test('C5.4h3b: duas linhas para a mesma turma: aborta a opção, guarda o HTML e avisa UMA vez (mesmo repetido)', async () => {
    falsos.linhas = async () => [linha(), linha()];
    const a = await correr();
    assert.match(a.texto, /ATENÇÃO: 2 linhas folha diferentes para a turma "TP1"/);
    assert.equal(a.r.sucesso, false);
    assert.deepEqual(falsos.html, ['ambigua-TP1']);
    assert.equal(falsos.pushes.length, 1);
    assert.match(falsos.pushes[0][0], /turma "TP1" ambígua/);
    await correr();
    assert.equal(falsos.pushes.length, 1, 'o mesmo alerta não se repete');
});

test('C5.4h3b: se o alerta imediato falha (o envio lança), só fica no registo e a opção continua abortada', async () => {
    falsos.linhas = async () => [linha(), linha()];
    falsos.erroDoPush = new Error('rede em baixo');
    const { r, texto } = await correr({ nome: 'UC A', opcoes: ['TP2'] });
    assert.match(texto, /não foi possível enviar alerta imediato: rede em baixo/);
    assert.equal(r.sucesso, false);
});

test('C5.4h3b: sem checkbox: «Sem vagas» só regista; sem esse texto (ou sem conseguir lê-lo) guarda o HTML', async () => {
    falsos.linhas = async () => [linha({ caixas: 0, texto: 'Sem vagas' })];
    let x = await correr();
    assert.match(x.texto, /Turma "TP1" sem vagas/);
    assert.deepEqual(falsos.html, []);
    falsos.linhas = async () => [linha({ caixas: 0, texto: 'outra coisa' })];
    x = await correr();
    assert.match(x.texto, /sem checkbox de "Inscrever"/);
    falsos.linhas = async () => [linha({ caixas: 0, innerFalha: true })];
    x = await correr();
    assert.match(x.texto, /sem checkbox de "Inscrever"/);
    assert.deepEqual(falsos.html, ['sem-checkbox-TP1', 'sem-checkbox-TP1']);
});

test('C5.4h3b: checkbox desativada: não clica', async () => {
    falsos.linhas = async () => [linha({ desativada: true })];
    const { r, texto } = await correr();
    assert.match(texto, /checkbox de "Inscrever" desativada/);
    assert.deepEqual(falsos.cliques, []);
    assert.equal(r.sucesso, false);
});

test('C5.4h3b: se o `check` falha clica; se não fica marcada (ou o `isChecked` falha) aborta a opção', async () => {
    falsos.linhas = async () => [linha({ checkFalha: true, marcada: false })];
    let x = await correr();
    assert.deepEqual(falsos.cliques, ['click'], 'o check falhou: usa o clique');
    assert.match(x.texto, /não ficou marcada — a abortar esta opção/);
    assert.equal(x.r.sucesso, false);
    falsos.linhas = async () => [linha({ marcada: 'erro' })];
    x = await correr();
    assert.match(x.texto, /não ficou marcada/);
});

test('C5.4h3b: com 0 ou 2 marcadas na tabela aborta e avisa antes de gravar; com exatamente 1 segue (simulado)', async () => {
    for (const marcadas of [0, 2]) {
        falsos.linhas = async () => [linha({ marcadas })];
        const x = await correr({ nome: 'UC A', opcoes: ['TQ' + marcadas] });
        assert.match(x.texto, new RegExp(`há ${marcadas} caixas?`));
        assert.equal(x.r.sucesso, false);
    }
    assert.equal(falsos.pushes.length, 2);
    assert.match(falsos.pushes[0][0], /estado inesperado antes de gravar \(TQ0\)/);
    falsos.linhas = async () => [linha({ marcadas: 1 })];
    const ok = await correr();
    assert.match(ok.texto, /confirmado: só esta está marcada na tabela/);
    assert.match(ok.texto, /\[DRY RUN\] Sem clique em/);
    assert.equal(ok.r.sucesso, true);
    assert.equal(ok.r.simulado, true);
});

test('C5.4h3b: sem ciclo nem config passados, `executarInscricao` usa um ciclo em memória', async () => {
    falsos.linhas = async () => [linha()];
    /** @type {string[]} */
    const logs = [];
    const r = await dry.executarInscricao(PAGINA, UC, m => logs.push(m));
    assert.equal(r.sucesso, true);
    assert.equal(r.simulado, true);
});

test('C5.4h3b: servidor 5xx ao reentrar na UC (depois de reconciliar) falha logo em vez de tentar as turmas', async () => {
    estadoHttp.registarEstadoHttp(PAGINA, 503);
    try {
        await assert.rejects(correr(UC, ciclo(undefined, false)), /servidor indisponível \(HTTP 503\) ao reentrar na UC «UC A»/);
    } finally { estadoHttp.registarEstadoHttp(PAGINA, 200); }
});

// ---- reconciliação de uma UC «incerta» ----

test('C5.4h3b: uma UC «gravada» (a ronda anterior parou depois do clique) passa a «incerta», conta +1 e reconcilia com a lista', async () => {
    falsos.naLista = async () => 'TP1';
    const { r, c } = await correr(UC, ciclo({ fase: 'gravada', tentativa: ['TP1'] }));
    assert.equal(r.fase, 'confirmada');
    assert.equal(r.reconciliada, true);
    assert.equal(r.gravacoesSemConfirmacao, 0);
    assert.equal(c.estado.ucs['UC A'].fase, 'incerta');
    assert.equal(c.estado.ucs['UC A'].gravacoesSemConfirmacao, 1);
    assert.match(c.estado.ucs['UC A'].motivo, /a gravação anterior não ficou confirmada/);
});

test('C5.4h3b: «incerta» sem turmas registadas (registo antigo) desiste sem ler a lista nem gravar', async () => {
    let leituras = 0;
    falsos.naLista = async () => { leituras++; return 'TP1'; };
    const { r } = await correr(UC, ciclo({ fase: 'incerta' }));
    assert.equal(r.desistir, true);
    assert.equal(r.fase, 'incerta');
    assert.match(String(r.motivo), /registo antigo\); nada a gravar/);
    assert.equal(leituras, 0);
});

test('C5.4h3b: «incerta» e a lista ilegível: não grava e fica «incerta» (sem desistir: tenta na ronda seguinte)', async () => {
    falsos.naLista = async () => null;
    const { r } = await correr(UC, ciclo({ fase: 'incerta', tentativa: ['TP1'] }));
    assert.equal(r.fase, 'incerta');
    assert.equal(r.desistir, undefined);
    assert.match(String(r.motivo), /não foi possível ler a lista de inscrições para reconciliar; nada a gravar/);
});

test('C5.4h3b: «incerta» e a lista mostra só parte das turmas: desiste e pede verificação à mão', async () => {
    falsos.naLista = async () => 'TP1';
    const { r } = await correr(UC_PERFIS, ciclo({ fase: 'incerta', tentativa: ['TP1', 'PL9'] }));
    assert.equal(r.desistir, true);
    assert.match(String(r.motivo), /a lista mostra só TP1 das turmas gravadas \(TP1, PL9\); nada a gravar/);
});

test('C5.4h3b: «incerta» e a lista mostra tudo mas faltam tipos: fica parcial e «pendente» (não «confirmada»)', async () => {
    falsos.naLista = async () => 'PL9 TP1';
    const { r } = await correr(UC_PERFIS, ciclo({ fase: 'incerta', tentativa: ['TP1'], jaInscritas: ['PL9'], faltam: ['T'] }));
    assert.equal(r.fase, 'pendente');
    assert.equal(r.parcial, true);
    assert.deepEqual(r.turmas, ['PL9', 'TP1']);
    assert.deepEqual(r.faltam, ['T']);
    assert.match(String(r.motivo), /parcial: já inscrito em PL9, TP1; faltam os tipos T/);
});

test('C5.4h3b: «incerta» e a lista não mostra nenhuma: volta a «pendente»; se não reentra na UC, acaba aí; se reentra, continua', async () => {
    falsos.naLista = async () => 'ZZ99';
    falsos.entrar = async () => false;
    let x = await correr(UC, ciclo({ fase: 'incerta', tentativa: ['TP1'] }));
    assert.equal(x.r.fase, 'pendente');
    assert.match(String(x.r.motivo), /não foi possível reentrar na UC depois de reconciliar com a lista/);
    assert.equal(x.c.estado.ucs['UC A'].fase, 'pendente');
    falsos.entrar = async () => true;
    falsos.linhas = async () => [linha()];
    x = await correr(UC, ciclo({ fase: 'incerta', tentativa: ['TP1'] }));
    assert.match(x.texto, /Reconciliação com a lista \("ZZ99"\): 0 de 1/);
    assert.equal(x.r.sucesso, true, 'a lista prova que não gravou: já se tenta outra vez');
});

// ---- reconciliação antes da 1.ª gravação ----

test('C5.4h3b: antes da 1.ª gravação, com perfis, a lista confirma só um tipo: guarda-o como parcial e tenta os que faltam', async () => {
    falsos.naLista = async () => 'TP1';
    const c = ciclo(undefined, false);
    /** @type {any} */
    let guardado = null;
    falsos.entrar = async () => { if (!guardado) guardado = JSON.parse(JSON.stringify(c.estado.ucs['UC A'])); return true; };
    falsos.linhas = async () => [];
    await correr(UC_PERFIS, c);
    assert.equal(guardado.parcial, true);
    assert.equal(guardado.reconciliada, undefined, 'a prova da transição não fica no registo');
    assert.deepEqual(guardado.jaInscritas, ['TP1']);
    assert.deepEqual(guardado.turmas, ['TP1']);
    assert.deepEqual(guardado.faltam, ['PL']);
});

test('C5.4h3b: a lista ilegível antes da 1.ª gravação só se tenta 2 vezes por execução, e se não reentra tenta na ronda seguinte', async () => {
    let leituras = 0;
    falsos.naLista = async () => { leituras++; return null; };
    const c = ciclo(undefined, false);
    falsos.linhas = async () => [];
    for (let i = 0; i < 3; i++) await correr(UC, c);
    assert.equal(leituras, 2, 'à terceira já não lê');
    falsos.entrar = async () => false;
    const x = await correr(UC, ciclo(undefined, false));
    assert.equal(x.r.fase, 'pendente');
    assert.match(String(x.r.motivo), /não foi possível voltar à UC depois de tentar ler a lista; nova tentativa na ronda seguinte/);
    assert.match(x.texto, /AVISO: não foi possível ler a lista de inscrições antes da primeira gravação/);
});

// ---- clicar em «Gravar» ----

/** Um botão com o que o clique faz; `n` é o que o `count` devolve. */
function botaoDe(n = 1, aoClicar = /** @type {() => Promise<void>} */ (async () => {})) {
    /** @type {any} */
    const b = { or() { return b; }, first() { return b; }, scrollIntoViewIfNeeded: async () => {}, count: async () => n, click: aoClicar };
    return { locator: () => b, getByRole: () => b, url: () => 'http://falso/depois', waitForLoadState: async () => { falsos.cliques.push('carregou'); } };
}

test('C5.4h3b: sem o botão «Gravar» devolve false (em simulação e a sério)', async () => {
    for (const modulo of [dry, real]) {
        /** @type {string[]} */
        const logs = [];
        assert.equal(await modulo.clicarConfirmar(botaoDe(0), m => logs.push(m)), false);
        assert.match(logs.join('\n'), /O botão "Gravar" não está na página/);
    }
});

test('C5.4h3b: em simulação nunca clica nem chama os ganchos', async () => {
    let clicou = false;
    let ganchos = 0;
    /** @type {string[]} */
    const logs = [];
    const r = await dry.clicarConfirmar(botaoDe(1, async () => { clicou = true; }), m => logs.push(m), () => { ganchos++; }, () => { ganchos++; });
    assert.equal(r, true);
    assert.equal(clicou, false);
    assert.equal(ganchos, 0);
    assert.match(logs.join('\n'), /\[DRY RUN\] Sem clique em/);
});

test('C5.4h3b: a sério (página falsa): antes → clique → carrega → depois, e o «depois» recebe o estado e o URL', async () => {
    /** @type {string[]} */
    const ordem = [];
    /** @type {any} */
    let recebido = null;
    const r = await real.clicarConfirmar(botaoDe(1, async () => { ordem.push('clique'); }), () => {}, () => { ordem.push('antes'); }, (/** @type {any} */ d) => { ordem.push('depois'); recebido = d; });
    assert.equal(r, true);
    assert.deepEqual(ordem, ['antes', 'clique', 'depois']);
    assert.deepEqual(recebido, { estadoHttp: 200, urlFinal: 'http://falso/depois', mensagens: ['mensagem da página'] });
    assert.deepEqual(falsos.cliques, ['carregou']);
});

test('C5.4h3b: se o clique lança (timeout) o «depois» corre na mesma e o erro volta a ser lançado', async () => {
    /** @type {string[]} */
    const ordem = [];
    const erro = new Error('timeout no clique');
    falsos.cliques = [];
    await assert.rejects(
        real.clicarConfirmar(botaoDe(1, async () => { ordem.push('clique'); throw erro; }), () => {}, () => { ordem.push('antes'); }, () => { ordem.push('depois'); }),
        e => e === erro
    );
    assert.deepEqual(ordem, ['antes', 'clique', 'depois']);
    assert.deepEqual(falsos.cliques, [], 'R546: sem resposta não há página nova por que esperar');
    await assert.rejects(real.clicarConfirmar(botaoDe(1, async () => { throw erro; }), () => {}), e => e === erro, 'sem ganchos também lança');
});

test('C5.4h3b: se o «antes» do clique falha, não clica', async () => {
    let clicou = false;
    await assert.rejects(
        real.clicarConfirmar(botaoDe(1, async () => { clicou = true; }), () => {}, () => { throw new Error('disco cheio'); }),
        /disco cheio/
    );
    assert.equal(clicou, false);
});

// ---- confirmar depois de gravar (a sério, página falsa) ----

async function gravarEConfirmar() {
    falsos.linhas = async () => [linha()];
    return correr(UC, ciclo(), real);
}

test('C5.4h3b: lista com a turma confirma; lista que lança cai para o feed; o feed confirma', async () => {
    falsos.naLista = async () => 'TP1';
    let x = await gravarEConfirmar();
    assert.match(x.texto, /Confirmado na lista de inscrições: UC A aparece com a turma TP1/);
    assert.equal(x.r.fase, 'confirmada');
    reiniciar();
    falsos.naLista = async () => { const e = new Error('lista caiu'); throw e; };
    falsos.eventoInscrito = () => true;
    x = await gravarEConfirmar();
    assert.match(x.texto, /Não foi possível confirmar pela lista \(.*\): lista caiu/);
    assert.match(x.texto, /Confirmado pelo feed de horários: UC A ficou inscrita na turma TP1/);
    assert.equal(x.r.sucesso, true);
});

test('C5.4h3b: lista ilegível ou com outra turma e o feed a lançar: não confirma e fica «incerta» (nunca regrava)', async () => {
    falsos.naLista = async () => null;
    falsos.eventos = async () => { throw new Error('feed caiu'); };
    let x = await gravarEConfirmar();
    assert.match(x.texto, /mostra nada legível para UC A, em vez de TP1/);
    assert.match(x.texto, /Não foi possível confirmar pelo feed de horários \(.*\): feed caiu/);
    assert.match(x.texto, /Sem confirmação de que a turma "TP1" ficou atribuída/);
    assert.equal(x.r.sucesso, false);
    assert.equal(x.r.fase, 'incerta');
    reiniciar();
    falsos.naLista = async () => 'XX1';
    x = await gravarEConfirmar();
    assert.match(x.texto, /A lista de inscrições mostra "XX1" para UC A, em vez de TP1/);
    assert.equal(x.r.fase, 'incerta');
});

test('R551: durante a pausa que o site pediu não se clica em «Gravar» nem se regista a gravação; depois dela, sim', async () => {
    const { criarRitmo } = require('../src/ritmo');
    let mono = 0, cliques = 0, antes = 0;
    /** @type {any} */ let ouvir;
    const b = { ...botao, or: () => b, first: () => b, click: async () => { cliques++; } };
    const pagina = { ...PAGINA, locator: () => b, getByRole: () => b, on: (/** @type {string} */ n, /** @type {any} */ f) => { if (n === 'response') ouvir = f; } };
    criarRitmo({ baseUrl: 'http://falso', monotono: () => mono, dormir: async ms => { mono += ms; } }).ligar(pagina);
    ouvir({ request: () => ({ url: () => 'http://falso/nonio/', resourceType: () => 'document' }), status: () => 429, headers: () => ({ 'retry-after': '30' }) });
    await assert.rejects(real.clicarConfirmar(pagina, () => {}, () => { antes++; }), /pediu uma pausa; faltam 30 s/);
    assert.deepEqual([cliques, antes], [0, 0]);
    mono = 30_000;
    assert.equal(await real.clicarConfirmar(pagina, () => {}, () => { antes++; }), true);
    assert.deepEqual([cliques, antes], [1, 1]);
});

test('R551: ao arrancar, a tentativa seguinte espera o que o site pediu', () => {
    const p = programa({ auth: true, cenario: { navegacoesFalhadas: 1, pausaPedidaMs: 1700 } });
    assert.equal(p.codigo, 0, p.erro);
    assert.match(p.saida, /Nova tentativa daqui a 1\.7 s/);
});

// ---- `main` e a linha de comandos, como programa ----

/** Pré-carga do filho: troca o que tocaria no browser, no site ou na rede. Corre no filho, sem ver nada deste ficheiro. */
function preCarga() {
    const fs = require('node:fs');
    const R = /** @type {string} */ (process.env.TESTE_RAIZ);
    const cen = JSON.parse(process.env.TESTE_CENARIO || '{}');
    /** @type {any[]} */
    const reg = [];
    const nota = (/** @type {string} */ k, /** @type {any} */ v = undefined) => { reg.push([k, v === undefined ? null : v]); fs.writeFileSync(/** @type {string} */ (process.env.TESTE_REGISTO), JSON.stringify(reg)); };
    const m = (/** @type {string} */ n) => require(`${R}/src/${n}`);
    const relogio = Date.now;
    const saltar = (/** @type {number} */ ms) => { Date.now = () => relogio() + ms; };
    let antesDoSalto = 0;
    /** @type {any} */
    let controller = null;
    const pw = require(`${R}/node_modules/playwright`);
    const pagina = { on: () => {}, url: () => cen.urlDaPagina || 'http://falso/nonio/', pause: async () => nota('pause'), isClosed: () => false, close: async () => {} };
    const browser = {
        isConnected: () => true,
        newContext: async (/** @type {any} */ o) => { nota('newContext', o === undefined ? 'sem-opcoes' : o); return { newPage: async () => pagina, route: async () => {} }; },
        close: async () => { nota('close'); if (cen.fecharFalha) throw new Error(cen.fecharFalha); }
    };
    pw.chromium.launch = async (/** @type {any} */ o) => { nota('launch', o); if (cen.abortarNoLaunch) controller.abort(); return browser; };
    m('nucleo').navegarComRetries = async (/** @type {any} */ _p, /** @type {string} */ url) => { nota('navegar', url); if (cen.abortarNaNavegacao) controller.abort();
        const vez = reg.filter(([k]) => k === 'navegar').length;
        if (cen.saltoNaNavegacao && vez === 1) saltar(cen.saltoNaNavegacao);
        if (vez <= (cen.navegacoesFalhadas || 0)) throw new Error('o site não respondeu');
        if (cen.presaNaNavegacao === vez) await new Promise(() => {});
    };
    const login = m('login');
    login.loginAutomatico = async (/** @type {any} */ _p, /** @type {string} */ u, /** @type {string} */ s) => { nota('login', [u, s]); if (cen.presoNoLogin === reg.filter(([k]) => k === 'login').length) await new Promise(() => {}); };
    login.irParaListaDeInscricoes = async () => { nota('irParaLista'); };
    m('escritaPrivada').guardarSessao = async () => { nota('guardarSessao'); };
    const notif = m('notificacoes');
    notif.enviarPush = async (/** @type {any} */ _c, /** @type {string} */ t, /** @type {string} */ corpo) => { nota('push', [t, corpo]); };
    notif.enviarPushSemAguardar = (/** @type {any} */ _c, /** @type {string} */ t, /** @type {string} */ corpo) => { nota('pushSemAguardar', [t, corpo]); };
    m('warmup').aquecerSessao = async (/** @type {any} */ o) => {
        nota('warmup', { alvoMs: o.alvoMs, offsetMs: o.offsetMs, intervaloMs: o.intervaloMs, temSinal: Boolean(o.signal), temRecuperar: typeof o.recuperarSessao === 'function' });
        if (cen.abortarNoWarmup) controller.abort();
        if (cen.saltoNoWarmup) { antesDoSalto = o.agora(); saltar(cen.saltoNoWarmup); nota('andou', o.agora() - antesDoSalto); }
        if (cen.recuperarNoWarmup) nota('recuperou', await o.recuperarSessao().then(() => 'sim', (/** @type {any} */ e) => `${e.code} ${e.message}`));
        if (cen.reabrirNoWarmup) nota('reabriu', await o.reabrir(Object.assign(new Error('presa'), { code: cen.reabrirNoWarmup })).then(() => 'sim', (/** @type {Error} */ e) => e.message));
    };
    if (cen.pausaPedidaMs) m('ritmo').criarRitmo = () => ({ faltaMs: () => cen.pausaPedidaMs, pausaMs: () => 0, ligar: () => {} });
    m('telemetria').instrumentarPedidos = () => ({ metricas: { pedidos: 1 }, ligar: () => nota('ligar'), finalizar: async () => nota('finalizarPedidos') });
    m('latencia').instrumentarLatencia = () => ({ metricas: { latencias: 1 }, ligar: () => {} });
    m('shutdown').instalarHandlersShutdown = (/** @type {any} */ o) => { controller = o.controller; return { sinal: cen.sinal, remover: () => nota('removerHandlers') }; };
    m('cicloDeInscricao').criarCiclo = () => async (/** @type {any} */ _p, /** @type {any[]} */ ucs, /** @type {any} */ o) => {
        nota('ciclo', { ucs: ucs.length, timeoutEsperaMs: o.timeoutEsperaMs, utilizador: o.credenciais.utilizador });
        nota('cicloH', { alvoMs: o.alvoMs, offsetMs: o.offsetMs });
        nota('loginAceite', o.loginAceite);
        if (antesDoSalto) nota('andouNoCiclo', o.agora() - antesDoSalto);
        if (cen.reabrirNoCiclo) nota('reabriuNoCiclo', typeof (await o.reabrir(Object.assign(new Error('presa'), { code: 'PRESO' }))).url);
        if (cen.abortarNoCiclo) controller.abort();
        if (cen.erroNoCiclo) throw new Error(cen.erroNoCiclo);
        return cen.resultados || [];
    };
}

/**
 * Corre `src/inscrever.js` como programa numa pasta nova, com a pré-carga. O ambiente do filho é feito de raiz (não herda o do teste).
 * @param {{ cenario?: any, env?: Record<string, string>, config?: any, auth?: boolean }} [pedido]
 */
function programa({ cenario = {}, env = {}, config = CONFIG, auth = false } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-c54h3b-filho-'));
    try {
        fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config));
        if (auth) fs.writeFileSync(path.join(dir, 'auth.json'), '{}');
        fs.writeFileSync(path.join(dir, 'pre.js'), `'use strict';\n(${preCarga.toString()})();\n`);
        const registo = path.join(dir, 'registo.json');
        const r = spawnSync(process.execPath, ['-r', path.join(dir, 'pre.js'), path.join(RAIZ, 'src', 'inscrever.js')], {
            cwd: dir, encoding: 'utf8', timeout: 30000,
            env: {
                PATH: process.env.PATH || '', TESTE_RAIZ: RAIZ, TESTE_REGISTO: registo, TESTE_CENARIO: JSON.stringify(cenario),
                SESSAO_LOCK_PATH: path.join(dir, 'sessao.lock'), AGENDADOR_LOCK_PATH: path.join(dir, 'agendador.lock'), ESTADO_PATH: path.join(dir, 'estado.json'),
                MOCK_BASE_URL: 'http://127.0.0.1:9', PLAYWRIGHT_BROWSERS_PATH: path.join(dir, 'sem-browsers'),
                INFORESTUDANTE_USER: 'aluno', INFORESTUDANTE_PASS: 'segredo', DRY_RUN: 'true', ...env
            }
        });
        /** @type {any[][]} */
        const reg = fs.existsSync(registo) ? JSON.parse(fs.readFileSync(registo, 'utf8')) : [];
        const dados = (/** @type {string} */ k) => reg.filter(([nome]) => nome === k).map(([, v]) => v);
        // Os ficheiros leem-se já, antes de a pasta do filho desaparecer.
        /** @type {Record<string, string>} */
        const ficheiros = {};
        for (const sub of ['outputs', 'debug/latencias']) {
            const pastaSub = path.join(dir, sub);
            if (fs.existsSync(pastaSub)) for (const f of fs.readdirSync(pastaSub)) ficheiros[`${sub}/${f}`] = fs.readFileSync(path.join(pastaSub, f), 'utf8');
        }
        const lista = (/** @type {string} */ sub) => Object.keys(ficheiros).filter(k => k.startsWith(`${sub}/`)).map(k => k.slice(sub.length + 1));
        const le = (/** @type {string} */ sub, /** @type {RegExp} */ padrao) => lista(sub).filter(f => padrao.test(f)).map(f => ficheiros[`${sub}/${f}`]);
        return { saida: r.stdout, erro: r.stderr, codigo: r.status, dados, lista, le };
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

const RESULTADOS = [{ uc: 'UC Um', turma: 'T1', sucesso: true, simulado: true }, { uc: 'UC Dois', turma: null, sucesso: false, motivo: 'sem vagas' }];

test('C5.4h3b: main em simulação, com sessão guardada: abre o browser, corre o ciclo, escreve o resumo e os ficheiros, notifica e fecha', () => {
    const p = programa({ auth: true, cenario: { resultados: RESULTADOS } });
    assert.equal(p.codigo, 0, p.erro);
    assert.deepEqual(p.dados('launch'), [{ headless: false, args: SEM_IMAGENS }], 'R551: sem imagens nem letras');
    assert.deepEqual(p.dados('newContext'), [{ storageState: 'auth.json' }]);
    assert.deepEqual(p.dados('navegar'), ['http://127.0.0.1:9/nonio/']);
    assert.deepEqual(p.dados('login'), [], 'a sessão guardada servia: sem login');
    assert.equal(p.dados('irParaLista').length, 1);
    assert.deepEqual(p.dados('warmup'), [], 'sem alvo no ambiente não aquece');
    assert.deepEqual(p.dados('ciclo'), [{ ucs: 2, timeoutEsperaMs: 60000, utilizador: 'aluno' }]);
    assert.match(p.saida, /Início da execução\. Modo: SIMULAÇÃO \(nada é gravado\)\./);
    assert.match(p.saida, /Tempo máximo GLOBAL de espera \(round-robin\), caso haja atraso: 1\.0 minutos\./);
    assert.match(p.saida, /A verificar 2 UCs SEQUENCIALMENTE/);
    assert.match(p.saida, /Resumo final:\n.*UC Um: sucesso \(T1, simulado\)\n.*UC Dois: falhou \(sem vagas\)/);
    assert.doesNotMatch(p.saida, /AVISO:/);
    const pushes = p.dados('pushSemAguardar');
    assert.equal(pushes[0][0], 'sniper: execução iniciada');
    assert.match(pushes[0][1], /modo SIMULAÇÃO.*UCs: 2\./);
    assert.equal(pushes[1][0], 'Resultado das inscrições');
    assert.deepEqual(p.dados('close'), [null]);
    assert.deepEqual(p.dados('removerHandlers'), [null]);
    assert.deepEqual(p.dados('finalizarPedidos'), [null]);
});

test('C5.4h3b: main grava o resultado, o registo da execução e as medidas, e só com `PAUSAR_NO_FIM` pausa a página', () => {
    let p = programa({ auth: true, cenario: { resultados: RESULTADOS }, env: { PAUSAR_NO_FIM: 'true' } });
    assert.deepEqual(p.dados('pause'), [null]);
    p = programa({ auth: true, cenario: { resultados: RESULTADOS } });
    assert.deepEqual(p.dados('pause'), []);
    assert.deepEqual(JSON.parse(p.le('outputs', /^resultado-\d+\.json$/)[0]), RESULTADOS);
    assert.match(p.le('outputs', /^execucao-\d+\.log$/)[0], /Resumo final:/);
    assert.deepEqual(JSON.parse(p.le('outputs', /^pedidos-\d+\.json$/)[0]), { pedidos: 1 });
    assert.deepEqual(JSON.parse(p.le('debug/latencias', /^latencias-\d+\.json$/)[0]), { latencias: 1 });
});

test('C5.4h3b: sem sessão guardada e na página de login faz o login automático com as credenciais do ambiente e guarda a sessão', () => {
    const p = programa({ cenario: { urlDaPagina: 'http://falso/login.do' } });
    assert.equal(p.codigo, 0, p.erro);
    assert.deepEqual(p.dados('newContext'), ['sem-opcoes']);
    assert.deepEqual(p.dados('login'), [['aluno', 'segredo']]);
    assert.equal(p.dados('guardarSessao').length, 1);
    assert.match(p.saida, /Sessão guardada expirou \(ou não existia\) — a fazer login automático/);
});

test('C5.4h3b: o tempo máximo vem de `TIMEOUT_ESPERA_MS`, do config (minutos) ou, sem nada, são 20 minutos', () => {
    let p = programa({ env: { TIMEOUT_ESPERA_MS: '90000' } });
    assert.match(p.saida, /atraso: 1\.5 minutos\./);
    assert.equal(p.dados('ciclo')[0].timeoutEsperaMs, 90000);
    const { timeoutEsperaMinutos: _omitido, ...semTempo } = CONFIG;
    p = programa({ config: semTempo });
    assert.match(p.saida, /atraso: 20\.0 minutos\./);
    assert.equal(p.dados('ciclo')[0].timeoutEsperaMs, 20 * 60 * 1000);
    p = programa({ config: { ...CONFIG, timeoutEsperaMinutos: 2 } });
    assert.equal(p.dados('ciclo')[0].timeoutEsperaMs, 120000);
});

test('C5.4h3b: `TIMEOUT_ESPERA_MS` inválido (zero, negativo, texto) pára antes do browser, avisa do erro fatal e sai com 1', () => {
    for (const valor of ['0', '-5', 'abc']) {
        const p = programa({ env: { TIMEOUT_ESPERA_MS: valor } });
        assert.equal(p.codigo, 1, `valor ${valor}`);
        assert.match(p.erro, /Erro fatal:.*TIMEOUT_ESPERA_MS tem de ser um número maior que zero/s);
        assert.deepEqual(p.dados('launch'), [], 'nem abre o browser');
        const push = p.dados('push');
        assert.equal(push[0][0], 'Resultado das inscrições');
        assert.match(push[0][1], /erro fatal: TIMEOUT_ESPERA_MS tem de ser um número maior que zero/);
    }
});

test('C5.4h3b: o aquecimento só corre com um alvo válido e leva o desvio e o intervalo (mínimo 15 s; por omissão 30 s)', () => {
    const alvo = '4102444800000';
    const aquecer = (/** @type {Record<string, string>} */ env) => programa({ env: { INFORESTUDANTE_ALVO_EPOCH_MS: alvo, ...env } }).dados('warmup');
    assert.deepEqual(aquecer({ INFORESTUDANTE_OFFSET_SERVIDOR_MS: '250', INFORESTUDANTE_KEEPALIVE_SEGUNDOS: '5' }),
        [{ alvoMs: 4102444800000 - 3000, offsetMs: 250, intervaloMs: 15000, temSinal: true, temRecuperar: true }]); // Beta B3: as rondas começam 3 s antes de H
    assert.equal(aquecer({ INFORESTUDANTE_KEEPALIVE_SEGUNDOS: '60' })[0].intervaloMs, 60000);
    assert.deepEqual(programa({ env: { INFORESTUDANTE_ALVO_EPOCH_MS: alvo, INFORESTUDANTE_OFFSET_SERVIDOR_MS: '250' } }).dados('cicloH'), [{ alvoMs: 4102444800000, offsetMs: 250 }], 'B3: o ciclo sabe a hora H, para a pausa curta na abertura');
    assert.deepEqual([aquecer({ INFORESTUDANTE_OFFSET_SERVIDOR_MS: 'x', INFORESTUDANTE_KEEPALIVE_SEGUNDOS: 'x' })[0].offsetMs, aquecer({ INFORESTUDANTE_KEEPALIVE_SEGUNDOS: 'x' })[0].intervaloMs], [0, 30000]);
    for (const invalido of ['0', '-1', 'x', '']) {
        assert.deepEqual(programa({ env: { INFORESTUDANTE_ALVO_EPOCH_MS: invalido } }).dados('warmup'), [], `alvo «${invalido}»`);
    }
});

test('R546: a pausa entre tentativas de entrar encolhe perto da hora H, contada pelo relógio do servidor', () => {
    const pausas = (/** @type {Record<string, string>} */ env) => [...programa({ cenario: { navegacoesFalhadas: 2 }, env }).saida.matchAll(/Nova tentativa daqui a ([\d.]+) s/g)].map(m => Number(m[1]));
    assert.deepEqual(pausas({}), [1, 2]);
    assert.deepEqual(pausas({ INFORESTUDANTE_ALVO_EPOCH_MS: String(Date.now() + 100_000), INFORESTUDANTE_OFFSET_SERVIDOR_MS: '80000' }), [1, 1]);
});

test('R550: o aquecimento e as rondas contam a hora por um relógio que não segue os saltos do computador', () => {
    const alvo = { INFORESTUDANTE_ALVO_EPOCH_MS: '4102444800000' };
    const p = programa({ cenario: { saltoNoWarmup: -3_600_000 }, env: alvo });
    assert.ok(Math.abs(p.dados('andou')[0]) < 60_000, `o relógio do aquecimento andou ${p.dados('andou')[0]} ms`);
    assert.ok(Math.abs(p.dados('andouNoCiclo')[0]) < 60_000);
    assert.match(p.saida, /O relógio do computador saltou/);
});

test('R550: um salto do relógio enquanto o site não responde não acaba com a janela nem a encolhe', () => {
    const p = programa({ cenario: { navegacoesFalhadas: 2, saltoNaNavegacao: 3_600_000 }, env: { TIMEOUT_ESPERA_MS: '60000' } });
    assert.equal(p.dados('ciclo').length, 1, p.saida);
    const { timeoutEsperaMs } = p.dados('ciclo')[0];
    assert.ok(timeoutEsperaMs > 40_000 && timeoutEsperaMs < 60_000, `ficaram ${timeoutEsperaMs} ms`);
});

test('R546: entrar com a sessão guardada também conta como ter entrado; a sessão renovada no aquecimento guarda-se', () => {
    assert.deepEqual(programa({ auth: true }).dados('loginAceite'), [true]);
    const p = programa({ cenario: { urlDaPagina: 'http://falso/login.do', recuperarNoWarmup: true }, env: { INFORESTUDANTE_ALVO_EPOCH_MS: '4102444800000' } });
    assert.equal(p.dados('login').length, 2);
    assert.equal(p.dados('guardarSessao').length, 2);
});

test('R546: renovar a sessão no aquecimento tem o tempo que falta até às rondas; sem tempo, fica para elas', () => {
    const renovar = (/** @type {number} */ faltaMs, cenario = {}) => programa({ cenario: { urlDaPagina: 'http://falso/login.do', recuperarNoWarmup: true, ...cenario }, env: { INFORESTUDANTE_ALVO_EPOCH_MS: String(Date.now() + faltaMs) } });
    const presa = renovar(9_500, { presoNoLogin: 2 });
    assert.match(presa.dados('recuperou')[0], /^PRESO a renovação da sessão: tempo limite de [34] s/);
    assert.equal(presa.dados('ciclo').length, 1, 'as rondas começam na mesma');
    const tarde = renovar(6_000);
    assert.match(tarde.dados('recuperou')[0], /falta pouco/);
    assert.equal(tarde.dados('login').length, 1);
});

test('R546: reabrir a meio das rondas abre só uma página nova, já sem esperar pelos estilos; quem entra é a ronda', () => {
    const p = programa({ auth: true, cenario: { reabrirNoCiclo: true } });
    assert.deepEqual(p.dados('reabriuNoCiclo'), ['function']);
    assert.equal(p.dados('navegar').length, 1);
    assert.match(p.saida, /deixam de contar para a espera/);
    assert.equal(p.codigo, 0, p.erro);
});

test('R546: reabrir durante o aquecimento volta a entrar no site; perto da hora só abre a página, e nunca passa por cima dela', () => {
    const reabrir = (/** @type {number} */ faltaMs, /** @type {any} */ cenario = {}) => programa({ auth: true, cenario: { reabrirNoWarmup: 'PRESO', ...cenario }, env: { INFORESTUDANTE_ALVO_EPOCH_MS: String(Date.now() + faltaMs) } });
    const cedo = reabrir(120_000);
    assert.equal(cedo.dados('navegar').length, 2);
    assert.match(cedo.saida, /deixam de contar para a espera/);
    assert.equal(reabrir(12_000).dados('navegar').length, 1, 'a 9 s das rondas já não se entra outra vez');
    const presa = reabrir(14_500, { presaNaNavegacao: 2, reabrirNoWarmup: 'OUTRO' });
    assert.match(presa.dados('reabriu')[0], /entrar no site: tempo limite de (8|9) s/);
    assert.equal(presa.dados('ciclo').length, 1);
    assert.match(presa.saida, /deixam de contar para a espera/, 'a entrada que ficou presa também ensina');
});

test('C5.4h3b: o modo aparece no arranque: `DRY_RUN=false` diz «GRAVAÇÃO REAL»; sem valor, ou com um valor desconhecido, simula e avisa', () => {
    // O filho não tem browser nem rede (pré-carga e `PLAYWRIGHT_BROWSERS_PATH` vazio): mesmo com `false` não há site para gravar.
    let p = programa({ env: { DRY_RUN: 'false' } });
    assert.match(p.saida, /Modo: GRAVAÇÃO REAL\./);
    assert.match(p.dados('pushSemAguardar')[0][1], /modo GRAVAÇÃO REAL/);
    assert.deepEqual(p.dados('launch'), [{ headless: false, args: SEM_IMAGENS }], 'só o dublê abriu');
    p = programa({ env: { DRY_RUN: '' } });
    assert.match(p.saida, /Modo: SIMULAÇÃO/);
    assert.match(p.saida, /AVISO: DRY_RUN não está definido: SIMULAÇÃO/);
    assert.match(p.dados('pushSemAguardar')[0][1], / AVISO: DRY_RUN não está definido/);
    p = programa({ env: { DRY_RUN: 'talvez' } });
    assert.match(p.saida, /AVISO: DRY_RUN tem um valor não reconhecido \(«talvez»\)/);
});

test('C5.4h3b: `HEADLESS=true` abre o browser sem janela', () => {
    assert.deepEqual(programa({ env: { HEADLESS: 'true' } }).dados('launch'), [{ headless: true, args: SEM_IMAGENS }]);
});

test('C5.4h3b: com o sinal de paragem dado em cada ponto, o programa para aí, fecha o browser e não corre mais nada nem notifica o resultado', () => {
    const pontos = [
        ['abortarNoLaunch', ['launch'], ['newContext', 'navegar', 'ciclo']],
        ['abortarNaNavegacao', ['launch', 'navegar'], ['irParaLista', 'ciclo']],
        ['abortarNoWarmup', ['warmup'], ['ciclo']]
    ];
    for (const [ponto, viu, naoViu] of /** @type {[string, string[], string[]][]} */ (pontos)) {
        const p = programa({ cenario: { [ponto]: true }, env: { INFORESTUDANTE_ALVO_EPOCH_MS: '4102444800000' } });
        assert.equal(p.codigo, 0, `${ponto}: ${p.erro}`);
        for (const k of viu) assert.ok(p.dados(k).length > 0, `${ponto}: viu ${k}`);
        for (const k of naoViu) assert.equal(p.dados(k).length, 0, `${ponto}: não devia ver ${k}`);
        assert.deepEqual(p.dados('close'), [null], `${ponto}: fecha o browser`);
        assert.deepEqual(p.dados('removerHandlers'), [null]);
        assert.equal(p.dados('pushSemAguardar').filter(([t]) => t === 'Resultado das inscrições').length, 0, `${ponto}: sem push de resultado`);
        assert.deepEqual(p.lista('outputs').filter(f => f.startsWith('resultado-')), [], `${ponto}: sem ficheiro de resultado`);
    }
});

test('C5.4h3b: se a paragem vem durante o ciclo, o que o ciclo devolveu ainda se guarda mas a página não se pausa; o registo diz o sinal (ou «sinal do sistema»)', () => {
    let p = programa({ cenario: { abortarNoCiclo: true, resultados: RESULTADOS, sinal: 'SIGTERM' }, env: { PAUSAR_NO_FIM: 'true' } });
    assert.equal(p.codigo, 0, p.erro);
    assert.deepEqual(p.dados('pause'), []);
    assert.deepEqual(JSON.parse(p.le('outputs', /^resultado-\d+\.json$/)[0]), RESULTADOS, 'o resultado parcial do ciclo fica guardado');
    p = programa({ cenario: { abortarNoCiclo: true, erroNoCiclo: 'ligação cortada', sinal: 'SIGTERM' } });
    assert.deepEqual(p.lista('outputs').filter(f => f.startsWith('resultado-')), [], 'sem resultado se o ciclo lançou');
    assert.equal(p.codigo, 0, 'um erro durante a paragem não é fatal');
    assert.match(p.saida, /Execução interrompida por SIGTERM; o estado guardado foi preservado\./);
    p = programa({ cenario: { abortarNoCiclo: true, erroNoCiclo: 'ligação cortada' } });
    assert.match(p.saida, /Execução interrompida por sinal do sistema;/);
});

test('C5.4h3b: um erro do ciclo sem paragem é fatal: fecha o browser, tira os ganchos, avisa e sai com 1', () => {
    const p = programa({ cenario: { erroNoCiclo: 'a página mudou' } });
    assert.equal(p.codigo, 1);
    assert.match(p.erro, /Erro fatal:.*a página mudou/s);
    assert.deepEqual(p.dados('close'), [null]);
    assert.deepEqual(p.dados('removerHandlers'), [null]);
    assert.match(p.dados('push')[0][1], /erro fatal: a página mudou/);
    assert.deepEqual(p.lista('outputs').filter(f => f.startsWith('resultado-')), []);
});

test('C5.4h3b: se o browser não fecha, o erro só fica no registo e as medidas guardam-se na mesma', () => {
    const p = programa({ auth: true, cenario: { fecharFalha: 'já estava fechado', resultados: RESULTADOS } });
    assert.equal(p.codigo, 0, p.erro);
    assert.match(p.saida, /Erro ao fechar o browser: já estava fechado/);
    assert.equal(p.le('outputs', /^pedidos-\d+\.json$/).length, 1);
});

test('C5.4h3b: com a sessão da conta tomada por outro processo vivo, recusa (regra 5) antes de ler a config ou abrir o browser', () => {
    const lock = require('../src/lock');
    const ficheiro = path.join(pasta, 'sessao-alheia.lock');
    const libertar = lock.adquirirLock(ficheiro, { rotulo: 'uma sessão na conta' });
    try {
        const p = programa({ env: { SESSAO_LOCK_PATH: ficheiro } });
        assert.equal(p.codigo, 1);
        assert.match(p.erro, /Erro: .*segunda sessão na mesma conta \(regra 5\)/s);
        assert.doesNotMatch(p.erro, /Erro fatal/);
        assert.deepEqual(p.dados('launch'), []);
        assert.deepEqual(p.dados('push'), [], 'sem o push de «erro fatal»');
        assert.equal(p.saida, '');
    } finally { libertar(); }
});
