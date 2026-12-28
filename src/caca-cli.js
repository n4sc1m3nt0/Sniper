'use strict';
/**
 * R541 (D465): `npm run caca -- [--inscrever] [--dias N] [--intervalo-segundos N] [--uma-vez]`. A camada do browser e do terminal da caça às vagas
 * (`src/cacaAsVagas.js`). Sem `--inscrever` só avisa. Com ele, só grava a sério com o modo real armado no `.env`, como o resto do sniper (D28).
 * Uma aba e uma sessão (regra 5): recusa com o agendador ligado e com uma abertura marcada no config.
 */
require('dotenv').config();
const { contar } = require('./plural');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const { lerConfig } = require('./config');
const { planearCiclos } = require('./ciclos');
const { modoDeGravacao } = require('./modo');
const { loginAutomatico, irParaListaDeInscricoes, CODIGO_LOGIN_RECUSADO } = require('./login');
const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes, turmasNaLista, classificarEstadoPagina } = require('./nucleo');
const { consultarDisponibilidade, limitarIntervaloSegundos } = require('./vigiaCore');
const { comLimite, ficouPreso } = require('./limite');
const { carregarEstado, registarFase } = require('./estado');
const { faseDe } = require('./maquinaEstados');
const { enviarPushSemAguardar } = require('./notificacoes');
const { recusarSeAgendadorAtivo } = require('./lock');
const { guardarSessao, garantirPastaPrivada, anexarPrivado, semParar } = require('./escritaPrivada');
const { caminhoSaida } = require('./saidas');
const { instalarHandlersShutdown } = require('./shutdown');
const { SEM_IMAGENS, semCalendario } = require('./navegador');
const { criarRitmo } = require('./ritmo');
const { vivo } = require('./aoVivo');
const { cacar, CODIGO_ABERTURA_NOVA, CODIGO_ORDENS_NOVAS } = require('./cacaAsVagas');
const { lerChoques } = require('./choques');
const { opcaoNoDisco } = require('./depoisDaHoraH');
const { selecionarUCs, VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');

const DIAS_POR_OMISSAO = 7;
const MAX_DIAS = 30;
/** R547: em modo de só avisar, o tempo que a conta fica livre depois de um aviso, para o dono entrar e se inscrever sem a caça lhe tirar a sessão. */
const FOLGA_DEPOIS_DE_AVISAR_MS = 10 * 60_000;

/**
 * R547: até quando corre a caça que o agendador lança depois da hora H, e se ele ainda tem outra abertura à espera. `null` quando foi o dono a ligá-la.
 * `jaAbriuMs` (R549): a última abertura que o agendador já fez. Conta-se pelo relógio do site, e o do computador pode ainda não ter lá chegado.
 * @param {Record<string, string | undefined>} env
 */
function lerPedidoDoAgendador(env) {
    const ateMs = Number(env.CACA_ATE_MS);
    return env.SESSAO_TOKEN && ateMs > 0 ? { ateMs, entreAberturas: env.CACA_ENTRE_ABERTURAS === '1', jaAbriuMs: Number(env.CACA_JA_ABRIU_MS) || 0 } : null;
}

/** @param {string[]} argv */
function lerArgumentos(argv) {
    const o = { inscrever: false, umaVez: false, dias: DIAS_POR_OMISSAO, intervaloSegundos: 60 };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--inscrever') o.inscrever = true;
        else if (a === '--uma-vez') o.umaVez = true;
        else if (a === '--dias' || a === '--intervalo-segundos') {
            const n = Number(argv[++i]);
            if (!Number.isFinite(n) || n <= 0) throw new Error(`${a} precisa de um número maior do que zero.`);
            if (a === '--dias') o.dias = Math.min(n, MAX_DIAS); else o.intervaloSegundos = limitarIntervaloSegundos(n);
        } else throw new Error(`Opção desconhecida: «${a}». Uso: npm run caca -- [--inscrever] [--dias 7] [--intervalo-segundos 60] [--uma-vez]`);
    }
    return o;
}

/** A primeira abertura do config que ainda não passou, por extenso, ou `null`. Um config sem datas não tem abertura. @param {any} config @param {number} agora */
function aberturaPorVir(config, agora) {
    let ciclos;
    try { ciclos = planearCiclos(config); } catch (_) { return null; }
    const proximo = ciclos.find(c => c.alvo.getTime() > agora);
    return proximo ? proximo.alvo.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : null;
}

/**
 * Abre o browser, entra e devolve o que a caça sabe fazer nele.
 * @param {{ config: any, estado: any, simular: boolean, outrasUCs?: { nome: string }[], log: (m: string) => void, ritmo?: ReturnType<typeof criarRitmo>, aoAbrir?: (browser: import('playwright').Browser) => void, limiteDosConflitosMs?: number }} p
 * @returns {Promise<import('./cacaAsVagas').Sessao>}
 */
async function abrirSessao({ config, estado, simular, outrasUCs = [], log, ritmo, aoAbrir = () => {}, limiteDosConflitosMs = 30_000 }) {
    const { executarInscricao, fecharResultado, verConflitosNoFim } = require('./inscrever'); // só aqui: lê o modo de gravação ao carregar
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false', args: SEM_IMAGENS });
    aoAbrir(browser);
    try {
        const contexto = await semCalendario(fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext());
        const page = await contexto.newPage(); // uma aba só (regra 5)
        vivo.ligar(page);
        ritmo?.ligar(page); // R551: uma sessão nova não esquece o que o site pediu
        page.on('dialog', d => { log(`Pop-up do site: «${d.message()}».`); d.accept().catch(() => {}); });
        const entrar = async () => {
            await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
            await guardarSessao(contexto);
        };
        const base = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
        await navegarComRetries(page, `${base}/nonio/`, log);
        if (page.url().toLowerCase().includes('login')) await entrar();
        await irParaListaDeInscricoes(page);
        const irALista = async () => {
            if (page.url().toLowerCase().includes('login')) { await entrar(); await irParaListaDeInscricoes(page); }
            await garantirNaListaDeInscricoes(page, log);
        };
        /** @type {any} */ let ultimoCiclo = null;
        const persistir = !simular; // em simulação o estado.json não muda: guarda o que se passou a sério
        return {
            async lerLista(ucs) {
                vivo.ronda();
                for (const uc of ucs) vivo.etapa(uc.nome, 'lista');
                await irALista();
                const lidas = new Map();
                for (const uc of ucs) lidas.set(uc.nome, await turmasNaLista(page, uc));
                if ([...lidas.values()].every(v => v === null)) throw new Error('nenhuma das tuas UCs está na lista de inscrições');
                for (const uc of outrasUCs) lidas.set(uc.nome, await turmasNaLista(page, uc)); // R557: o que já tens nas que não se vigiam também ocupa horário
                return lidas;
            },
            async vagasDe(uc) {
                vivo.etapa(uc.nome, 'abrir');
                await irALista();
                if (!(await entrarNaPaginaDaUC(page, uc, log))) return { ilegivel: 'a UC não está na lista' };
                const estadoDaPagina = await classificarEstadoPagina(page);
                if (estadoDaPagina === 'inscricoes_fechadas') return null;
                if (estadoDaPagina !== 'inscricoes_abertas') return { ilegivel: estadoDaPagina };
                return consultarDisponibilidade(page, /** @type {{ opcoes: string[] }} */ (uc));
            },
            async inscrever(uc) {
                if (faseDe(estado.ucs[uc.nome]) === 'falhada') registarFase(estado, uc.nome, 'pendente', { motivo: 'caça às vagas' }, { persistir: false });
                const ciclo = ultimoCiclo = { estado, persistir }; // novo a cada tentativa: o que a lista mostra lê-se outra vez antes de gravar
                const resultado = await executarInscricao(page, uc, log, config, ciclo).catch((/** @type {any} */ erro) => {
                    // R547: também a que ficou sem resposta depois do clique, que já não conta para o limite do motor (D473)
                    erro.depoisDaRecusa = Boolean(/** @type {any} */ (ciclo).recusou) || faseDe(estado.ucs[uc.nome]) === 'gravada'; // R546: a caça conta-a, para não repetir o «Gravar» sem fim
                    throw erro;
                });
                fecharResultado(ciclo, resultado);
                return resultado;
            },
            /** R546: já não se veem antes de gravar. Uma página que fique presa aqui larga-se: o erro sobe, e a caça recomeça com um browser novo. */
            async verConflitos() {
                if (!ultimoCiclo?.conflitosPorVer?.length) return;
                try { await comLimite(verConflitosNoFim(page, ultimoCiclo, config, log), limiteDosConflitosMs, 'os conflitos de horário'); } catch (erro) {
                    if (ficouPreso(erro)) throw erro;
                    log(`Não foi possível ver os conflitos de horário: ${/** @type {Error} */ (erro).message}`);
                }
            },
            confirmar(uc, turmas) {
                registarFase(estado, uc.nome, 'incerta', { ...estado.ucs[uc.nome] }, { persistir: false });
                registarFase(estado, uc.nome, 'confirmada', { turma: turmas.join(' e '), turmas, reconciliada: true, gravacoesSemConfirmacao: 0 }, { persistir });
            },
            fechar: () => browser.close()
        };
    } catch (erro) {
        await browser.close().catch(() => {});
        throw erro;
    }
}

/** No Mac, segura o sono enquanto este processo viver. Noutro sistema não faz nada. */
function segurarSono(plataforma = process.platform, lancar = spawn) {
    if (plataforma !== 'darwin') return;
    const filho = lancar('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' });
    filho.on('error', () => {}); // sem ele a caça corre na mesma, com o Mac acordado
    filho.unref();
}

/** @param {string[]} argv @param {{ saida?: (m: string) => void, avisar?: typeof enviarPushSemAguardar, segurar?: () => void }} [injetados] */
async function main(argv, { saida = console.log, avisar = enviarPushSemAguardar, segurar = segurarSono } = {}) {
    const op = lerArgumentos(argv);
    const inteiro = lerConfig();
    const config = selecionarUCs(inteiro, process.env[VARIAVEL_DAS_UCS]);
    const outrasUCs = inteiro.unidadesCurriculares.filter((/** @type {any} */ u) => !config.unidadesCurriculares.some((/** @type {any} */ v) => v.nome === u.nome));
    const agendador = lerPedidoDoAgendador(process.env);
    if (!process.env.INFORESTUDANTE_USER || !process.env.INFORESTUDANTE_PASS) throw new Error('Falta a tua conta da universidade. Abre o sniper e preenche-a nas Configurações.');
    const abertura = agendador ? null : aberturaPorVir(config, Date.now());
    if (abertura) throw new Error(`Tens uma abertura marcada para ${abertura}. A caça às vagas é para depois dela: até lá, a conta fica livre para o agendador.`);
    recusarSeAgendadorAtivo('caça às vagas');
    const { simular } = modoDeGravacao(process.env.DRY_RUN);

    const ficheiro = caminhoSaida(`caca-${Date.now()}.log`);
    semParar(() => garantirPastaPrivada(path.dirname(ficheiro)));
    const log = (/** @type {string} */ m) => { saida(m); semParar(() => anexarPrivado(ficheiro, `${new Date().toISOString()} ${m}\n`)); };

    log(op.inscrever
        ? `Caça às vagas: com inscrição nas UCs onde ainda não tens turma. Modo: ${simular ? 'SIMULAÇÃO (nada é gravado)' : 'GRAVAÇÃO REAL'}.`
        : 'Caça às vagas: só com aviso, sem inscrição.');
    log(`A ver de ${op.intervaloSegundos} em ${op.intervaloSegundos} segundos, ${op.umaVez ? 'uma vez' : agendador ? `até ${new Date(agendador.ateMs).toLocaleString('pt-PT')}` : `durante ${contar(op.dias, 'dia')}`}.${agendador ? '' : ' Ctrl+C pára.'}`);
    if (!agendador) segurar(); // o agendador já corre com o sono seguro

    const controller = new AbortController();
    /** @type {import('playwright').Browser | null} */
    let browser = null;
    // R547: se o agendador morrer, a caça dele não fica sozinha ligada à conta.
    const pai = process.ppid;
    const vigiaDoPai = agendador ? setInterval(() => { if (process.ppid !== pai) controller.abort('o agendador parou'); }, 5000) : undefined;
    const shutdown = instalarHandlersShutdown({ controller, log, fecharBrowser: async () => { await browser?.close(); } });
    try {
        const estado = carregarEstado();
        const ritmo = criarRitmo({ baseUrl: process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt', log });
        vivo.comecar({ origem: 'caca', modo: simular ? 'simulacao' : 'gravacao', cadeiras: config.unidadesCurriculares.map((/** @type {any} */ uc) => uc.nome), ritmo });
        const r = await cacar({
            aoEsperar: vivo.proxima,
            pausaPedidaMs: ritmo.faltaMs, choques: lerChoques(config),
            ucs: config.unidadesCurriculares, registoDe: nome => estado.ucs[nome],
            abrir: () => abrirSessao({ config, estado, simular, outrasUCs, log, ritmo, aoAbrir: b => { browser = b; } }),
            inscreverSozinho: op.inscrever, simular, intervaloMs: op.intervaloSegundos * 1000, umaVez: op.umaVez,
            duracaoMs: agendador ? Math.max(0, agendador.ateMs - Date.now()) : op.dias * 86_400_000, folgaDepoisDeAvisarMs: FOLGA_DEPOIS_DE_AVISAR_MS,
            avisarDoFim: !agendador, // o agendador sabe o que vem a seguir, e é ele que o diz
            temAberturaMarcada: () => { if (agendador?.entreAberturas) return null; try { return aberturaPorVir(lerConfig(), Math.max(Date.now(), agendador?.jaAbriuMs ?? 0)); } catch (_) { return null; } }, // o config pode mudar a meio
            ordensNovas: () => agendador !== null && opcaoNoDisco(op.inscrever ? 'inscrever' : 'avisar') !== (op.inscrever ? 'inscrever' : 'avisar'), // R549: mudou-se na CLI a meio
            log, avisar: (titulo, corpo) => avisar(config, titulo, corpo, log), sinal: controller.signal
        });
        log(r.apanhadas.length ? `Apanhadas: ${r.apanhadas.map(a => `${a.uc} (${a.turma})`).join('; ')}${simular ? ' — em simulação' : ''}.` : 'Nenhuma vaga apanhada desta vez.');
        return r;
    } finally {
        clearInterval(vigiaDoPai);
        vivo.terminar();
        shutdown.remover();
    }
}

if (require.main === module) {
    main(process.argv.slice(2)).then(r => {
        const filha = lerPedidoDoAgendador(process.env) !== null;
        if (r.fim === 'login') process.exitCode = filha ? CODIGO_LOGIN_RECUSADO : 1;
        if (r.fim === 'abertura' && filha) process.exitCode = CODIGO_ABERTURA_NOVA;
        if (r.fim === 'ordens') process.exitCode = CODIGO_ORDENS_NOVAS;
    })
        .catch(erro => { console.error(`A caça às vagas não arrancou: ${/** @type {Error} */ (erro).message}`); process.exitCode = 1; });
}

module.exports = { main, lerArgumentos, lerPedidoDoAgendador, aberturaPorVir, abrirSessao, segurarSono };
