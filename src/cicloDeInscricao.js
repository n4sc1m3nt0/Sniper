'use strict';
// R366: o ciclo de rondas (round-robin sequencial das UCs pendentes) saiu de `inscrever.js`.
// O que só `inscrever.js` sabe fazer (gravar uma UC, fechar o resultado, alertar) entra por `criarCiclo`,
// para este módulo não importar `inscrever.js` (sem dependência circular) e poder ser testado com dublês.
const { depoisDaAbertura } = require('./linhasDoResultado');
const { loginAutomatico, irParaListaDeInscricoes, loginFoiRecusado } = require('./login');
const { carregarEstado, registarFase, resultadoConcluido } = require('./estado');
const { faseDe } = require('./maquinaEstados');
const { classificarErro } = require('./erros');
const { performance } = require('node:perf_hooks');
const { timeoutDaUC } = require('./resiliencia');
const { enviarPushSemAguardar } = require('./notificacoes');
const { pausaDaRonda } = require('./pausaEntreRondas');
const { esperaPelaAbertura } = require('./abertura');
const { criarVigiaDoSite, planoManual, ALERTA_DO_SITE_MS } = require('./alertaDoSite');
const { comVigia, comLimite, ficouPreso } = require('./limite');
const { paginaMorta } = require('./navegador');
const { foiPausaPedida } = require('./ritmo');
const { estadoHttpDaPagina } = require('./estadoHttp');
const { vivo } = require('./aoVivo');

/** R551: uma pausa pedida pelo site maior do que isto avisa-se: quem puder, faz à mão. */
const AVISAR_DA_PAUSA_MS = 30_000;

/** R546: um passo sem um pedido, uma resposta nem uma linha no registo durante este tempo está preso (o que mais espera em silêncio é o login, 30 s). */
const PARADO_MS = 35_000;
/** R546: tantas tentativas seguidas falhadas de reabrir o browser, e o processo acaba com erro: o agendador lança outro de novo. */
const MAX_REABERTURAS_FALHADAS = 5;
/** R546: com a palavra-passe já aceite nesta execução, uma recusa é quase de certeza do site; repete-se cada vez mais devagar, para não bloquear a conta. */
const ESPERAS_DO_LOGIN_MS = [60_000, 120_000, 240_000, 480_000];
const LIMITE_DOS_CONFLITOS_MS = 30_000;
const SINAIS_DA_PAGINA = ['request', 'requestfinished', 'requestfailed', 'framenavigated', 'domcontentloaded', 'load'];

/** Beta B2: páginas que o bot reconhece e em que espera; qualquer outra, sem inscrições abertas, conta como possível mudança do site. */
const ESTADOS_QUE_O_BOT_ENTENDE = new Set(['inscricoes_fechadas', 'sessao_expirada', 'servico_indisponivel', 'multiplos_separadores']);
const {
    guardarScreenshot,
    classificarEstadoPagina,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    turmasNaLista
} = require('./nucleo');
const { listaMostraTurma } = require('./turmaNaLista');

/**
 * @param {any} page
 * @param {{ utilizador: string | undefined, password: string | undefined }} credenciais vêm do ambiente e podem faltar (o login diz o que falta)
 * @param {(mensagem: string) => void} log
 * @param {() => void} [aoEntrar] R546: chamado mal o site aceita a palavra-passe
 */
async function recuperarSessaoSeNecessario(page, credenciais, log, aoEntrar = () => {}) {
    if (!page.url().toLowerCase().includes('login')) return false;
    log('  Sessão expirou — a fazer login automático antes de continuar a navegação...');
    await loginAutomatico(page, credenciais.utilizador, credenciais.password);
    aoEntrar();
    await irParaListaDeInscricoes(page);
    return true;
}

/**
 * @param {any} page
 * @param {number} restanteMs
 */
function configurarTimeoutDaPagina(page, restanteMs) {
    const timeoutMs = Math.max(100, Math.min(20000, restanteMs));
    page.__inforestudanteTimeoutMs = timeoutMs;
    if (typeof page.setDefaultTimeout === 'function') page.setDefaultTimeout(timeoutMs);
    if (typeof page.setDefaultNavigationTimeout === 'function') page.setDefaultNavigationTimeout(timeoutMs);
}

/**
 * R546: uma UC que o `estado.json` dá por inscrita e que a lista do site não mostra (alguém a mudou, ou o servidor desfez) avisa-se; não se mexe nela.
 * @param {any} page @param {{ uc: any, turmas: string[] }[]} confirmadas @param {(mensagem: string) => void} log
 * @param {(chave: string, titulo: string, corpo: string, log: (mensagem: string) => void) => Promise<void>} alertar
 */
async function conferirConfirmadas(page, confirmadas, log, alertar) {
    for (const { uc, turmas } of confirmadas) {
        const naLista = await turmasNaLista(page, uc);
        if (typeof naLista !== 'string' || turmas.every(turma => listaMostraTurma(turma, naLista))) continue;
        log(`  [${uc.nome}] AVISO: a inscrição em ${turmas.join(' e ')} estava confirmada, mas a lista mostra ${naLista || 'nenhuma turma'}. Nada foi alterado; confirma à mão.`);
        await alertar(`confirmada-${uc.nome}`, `sniper: confirma à mão — ${uc.nome}`, `A inscrição em ${turmas.join(' e ')} estava confirmada, mas a lista do site mostra ${naLista || 'nenhuma turma'}.`, log);
    }
}

/**
 * @param {{
 *   executarInscricao: (page: any, uc: any, log: (mensagem: string) => void, config: any, ciclo: any) => Promise<any>,
 *   fecharResultado: (ciclo: any, resultado: any) => void,
 *   fecharSemSucesso: (ciclo: any, resultado: any) => void,
 *   alertarUmaVez: (chave: string, titulo: string, corpo: string, log: (mensagem: string) => void) => Promise<void>,
 *   verConflitosNoFim?: (page: any, ciclo: any, config: any, log: (mensagem: string) => void) => Promise<void>
 * }} deps
 */
function criarCiclo({ executarInscricao, fecharResultado, fecharSemSucesso, alertarUmaVez, verConflitosNoFim }) {
    /**
     * Processa TODAS as UCs numa ÚNICA aba, em round-robin sequencial: por
     * ronda, verifica cada UC pendente uma de cada vez (nunca em paralelo —
     * o InforEstudante bloqueia explicitamente múltiplos separadores/abas na
     * mesma sessão). As que já tiveram sucesso saem da lista de pendentes; as
     * outras ficam para a ronda seguinte, até a secção de inscrição abrir ou o
     * tempo limite global esgotar.
     * @param {any} page
     * @param {any[]} ucsIniciais
     * @param {{ log: (mensagem: string) => void, timeoutEsperaMs: number, credenciais: any, config?: any, estadoExecucao?: any, sinalAbort?: AbortSignal | null, latencia?: any, alertaDoSiteMs?: number, alvoMs?: number, offsetMs?: number, incertezaMs?: number, agora?: () => number, ritmo?: { faltaMs: () => number, pausaMs: () => number }, janelaAntesMs?: number,
     *   reabrir?: (erro: unknown) => Promise<any>, aposLogin?: () => Promise<void>, loginAceite?: boolean, leituraObrigatoria?: boolean, paradoMs?: number, esperasDoLoginMs?: number[] }} opcoes
     *   R365: um objeto em vez de nove parâmetros posicionais; `log`, `timeoutEsperaMs` e `credenciais` são obrigatórios.
     *   R546: `reabrir` devolve uma página nova quando esta morreu ou ficou presa (sem ele, nada se reabre); `aposLogin`: guarda a sessão nova; `loginAceite`: já
     *   se entrou nesta execução, com a palavra-passe ou com a sessão guardada; `leituraObrigatoria`: não se grava uma UC sem ler a lista (o `estado.json` perdeu-se).
     */
    async function processarTodasSequencialmente(page, ucsIniciais, opcoes) {
        const { log: escrever, reabrir, aposLogin = async () => {}, leituraObrigatoria = false, paradoMs = PARADO_MS, esperasDoLoginMs = ESPERAS_DO_LOGIN_MS, timeoutEsperaMs, credenciais, config = {}, estadoExecucao = carregarEstado(), sinalAbort = null, latencia = null, alertaDoSiteMs = ALERTA_DO_SITE_MS, alvoMs = NaN, offsetMs = 0, incertezaMs, agora = Date.now, ritmo = undefined, janelaAntesMs = undefined } = opcoes;
        // R550: o tempo que passou conta-se pelo relógio monótono; `agora` só serve para saber a que distância está a hora H.
        let sinalEm = performance.now();
        const darSinal = () => { sinalEm = performance.now(); };
        const log = (/** @type {string} */ mensagem) => { darSinal(); escrever(mensagem); };
        const prepararPagina = (/** @type {any} */ p) => {
            for (const nome of SINAIS_DA_PAGINA) p.on(nome, darSinal);
            p.on('dialog', async (/** @type {import('playwright').Dialog} */ dialog) => {
                log(`  Pop-up do browser detetado: "${dialog.message()}" — a aceitar automaticamente.`);
                await dialog.accept().catch(() => {});
            });
        };
        prepararPagina(page);
        /** @type {Promise<void>} */
        let passoAberto = Promise.resolve();
        /** Um passo inteiro (uma UC, uma leitura), que se larga se deixar de dar sinais de vida. @template T @param {string} oque @param {() => Promise<T>} fazer @returns {Promise<T>} */
        const comPasso = (oque, fazer) => {
            darSinal();
            const passo = fazer();
            passoAberto = passo.then(() => {}, () => {});
            return comVigia(passo, { paradoMs, ultimoSinal: () => sinalEm, agora: () => performance.now(), oque, cadaMs: Math.min(500, paradoMs / 4) });
        };
        const esperar = (/** @type {number} */ ms) => new Promise(resolve => {
            const acabar = () => { clearTimeout(relogio); sinalAbort?.removeEventListener('abort', acabar); resolve(undefined); };
            const relogio = setTimeout(acabar, Math.max(0, ms));
            sinalAbort?.addEventListener('abort', acabar, { once: true });
        });
        const tempoMs = () => timeoutEsperaMs - (performance.now() - inicio);
        /** R551: enquanto o site pede uma pausa, não se lhe pede nada. */
        const esperarPeloSite = async () => {
            const falta = ritmo?.faltaMs() ?? 0;
            if (falta <= 0) return;
            log(`  O site pediu uma pausa: novo pedido daqui a ${Math.ceil(falta / 1000)} s.`);
            if (falta > AVISAR_DA_PAUSA_MS) await alertarUmaVez('site-pede-pausa', 'sniper: o site pediu uma pausa', `O InforEstudante está sobrecarregado e pediu para esperar ${Math.ceil(falta / 1000)} s. O sniper continua logo a seguir. Se conseguires entrar, vai fazendo à mão:\n${planoManual([...pendentes.values()])}`, log);
            for (let ms = falta; ms > 0 && tempoMs() > 0 && !sinalAbort?.aborted; ms = ritmo?.faltaMs() ?? 0, darSinal()) await esperar(Math.min(1000, ms, tempoMs()));
        };
        let reaberturasFalhadas = 0;
        /** Uma página nova no lugar da que morreu ou ficou presa. Fechar a antiga também acaba com o que lá tenha ficado a meio. @param {unknown} erro */
        const paginaNova = async erro => {
            if (!reabrir) return;
            try {
                page = await reabrir(erro);
                await comLimite(passoAberto, 2000, 'o passo largado').catch(() => {}); // a página dele já fechou: acaba logo, e nada dele se mistura com o que vem a seguir
                prepararPagina(page);
                reaberturasFalhadas = 0;
                log('  Página nova pronta.');
            } catch (err) {
                reaberturasFalhadas++;
                log(`  Não foi possível abrir uma página nova (${reaberturasFalhadas}/${MAX_REABERTURAS_FALHADAS}): ${/** @type {Error} */ (err).message}`);
                if (reaberturasFalhadas >= MAX_REABERTURAS_FALHADAS) throw err;
                await esperar(1000);
            }
        };

        let loginAceite = opcoes.loginAceite === true;
        let recusasDoLogin = 0;
        let proximoLoginEm = 0;
        const renovarSessao = async () => {
            if (!page.url().toLowerCase().includes('login')) return;
            if (performance.now() < proximoLoginEm) {
                const falta = Math.min(proximoLoginEm - performance.now(), timeoutEsperaMs - (performance.now() - inicio));
                log(`  O site recusou o login há pouco; nova tentativa daqui a ${Math.ceil(falta / 1000)} s.`);
                for (const fim = performance.now() + falta; performance.now() < fim && !sinalAbort?.aborted; darSinal()) await esperar(Math.min(1000, fim - performance.now()));
                if (sinalAbort?.aborted || performance.now() < proximoLoginEm) throw new Error('o tempo acabou antes de poder repetir o login');
            }
            try {
                await recuperarSessaoSeNecessario(page, credenciais, log, () => { loginAceite = true; recusasDoLogin = 0; });
            } catch (err) {
                if (!loginFoiRecusado(err)) throw err;
                recusasDoLogin++;
                if (!loginAceite && recusasDoLogin >= 2) throw Object.assign(/** @type {Error} */ (err), { fatal: true }); // nunca entrou nesta execução: a palavra-passe está errada
                proximoLoginEm = performance.now() + (esperasDoLoginMs[Math.min(recusasDoLogin, esperasDoLoginMs.length) - 1] ?? 0);
                await alertarUmaVez('login-recusado', 'sniper: o site recusou o login', `A sessão acabou e o site não deixou entrar outra vez. O sniper continua a tentar. Se puderes, vai fazendo à mão:\n${planoManual([...pendentes.values()])}`, log);
                throw err;
            }
            await aposLogin().catch(err => log(`  Não foi possível guardar a sessão nova: ${err.message}`));
        };
        /** Chega à lista, entrando outra vez no mesmo passo se a sessão tiver acabado. */
        const chegarALista = async () => {
            await renovarSessao();
            try { await garantirNaListaDeInscricoes(page, log); } catch (err) {
                if (paginaMorta(page, err) || !page.url().toLowerCase().includes('login')) throw err;
                await renovarSessao();
                await garantirNaListaDeInscricoes(page, log);
            }
        };

        const resultados = [];
        /** @type {{ uc: any, turmas: string[] }[]} */
        const jaConfirmadas = [];
        /** @type {any} */
        const ciclo = { estado: estadoExecucao, ...(leituraObrigatoria ? { leituraObrigatoria: true } : {}) }; // C1.1: o estado de cada UC vai para estado.json a cada mudança de fase
        const pendentes = new Map();
        ciclo.porFazer = () => [...pendentes.values()]; // R557
        const inicioPorUC = new Map();
        const timeoutPorUC = new Map();
        const inicio = performance.now();
        for (const uc of ucsIniciais) {
            if (resultadoConcluido(estadoExecucao, uc.nome)) {
                const guardado = estadoExecucao.ucs[uc.nome];
                log(`  [${uc.nome}] Já concluída na turma ${guardado.turma}; a ignorar por idempotência.`);
                vivo.etapa(uc.nome, 'confirmada', { turma: guardado.turma });
                resultados.push({ ...guardado, retomada: true });
                jaConfirmadas.push({ uc, turmas: guardado.turmas ?? String(guardado.turma).split(' e ') });
            } else {
                if (faseDe(estadoExecucao.ucs[uc.nome]) === 'falhada') registarFase(estadoExecucao, uc.nome, 'pendente', { motivo: 'nova execução' }, { persistir: false });
                pendentes.set(uc.nome, uc);
                inicioPorUC.set(uc.nome, inicio);
                timeoutPorUC.set(uc.nome, timeoutDaUC(uc, timeoutEsperaMs));
            }
        }
        const ultimoMotivo = new Map();
        const vigiaDoSite = criarVigiaDoSite({ limiteMs: alertaDoSiteMs }); // Beta B2: o site que mudou avisa-se em 30 s, não no fim

        // A sessão tem de ser verificada antes de navegar para a lista; no caso
        // de expiração, os seletores da aplicação já não existem na página login.
        try {
            await esperarPeloSite();
            if (!sinalAbort?.aborted) {
                await comPasso('a primeira ida à lista', chegarALista);
                await comPasso('conferir as inscritas', () => conferirConfirmadas(page, jaConfirmadas, log, alertarUmaVez)).catch(() => { /* é só um aviso */ });
            }
        } catch (err) {
            if (sinalAbort?.aborted) log('Navegação inicial interrompida; a preservar o estado antes de sair.');
            else if (foiPausaPedida(err)) log(`  Ainda sem a lista: ${/** @type {Error} */ (err).message}.`);
            else if (!reabrir || /** @type {any} */ (err).fatal) throw err;
            else {
                log(`  Ainda sem a lista (${classificarErro(err)}): ${/** @type {Error} */ (err).message} — a tentar de novo.`);
                await paginaNova(err);
            }
        }

        let recomecou = false;
        let voltaMs = NaN; // R554: quanto levou a última visita a uma UC fechada, até se voltar à lista
        /** @type {number | null} */
        let visitaEm = null;
        while (pendentes.size > 0 && performance.now() - inicio < timeoutEsperaMs && !sinalAbort?.aborted) {
            vivo.ronda();
            let houveAbertas = false; // Beta B3: uma volta que encontrou inscrições abertas não espera pela seguinte
            let fechadasAntes = 0;
            let aEsperaDeH = false; // R554
            let recomecar = false; // R546: esta UC abriu a meio da volta; as de cima, mais importantes, também devem ter aberto
            for (const [nome, uc] of pendentes) {
                await esperarPeloSite();
                if (sinalAbort?.aborted) break;
                if (performance.now() - inicio >= timeoutEsperaMs) break;

                const restanteUC = timeoutPorUC.get(nome) - (performance.now() - inicioPorUC.get(nome));
                if (restanteUC <= 0) {
                    const limiteMinutos = uc.timeoutEsperaMinutos || Math.round(timeoutPorUC.get(nome) / 60000);
                    const resultado = { uc: nome, turma: null, sucesso: false, motivo: `timeout individual da UC (${limiteMinutos} min)` };
                    log(`  [${nome}] Timeout individual atingido; a passar à próxima UC.`);
                    fecharSemSucesso(ciclo, resultado);
                    resultados.push(resultado);
                    pendentes.delete(nome);
                    continue;
                }
                configurarTimeoutDaPagina(page, restanteUC);

                try {
                    // Sessão pode ter expirado a meio: relogar antes de usar
                    // seletores que só existem dentro da aplicação autenticada.
                    vivo.etapa(nome, 'lista');
                    await comPasso(`[${nome}] ir à lista`, chegarALista);
                    if (visitaEm !== null) { voltaMs = performance.now() - visitaEm; visitaEm = null; }
                    latencia?.definirUC(nome);
                    // R546: a lista já está à frente; o que ela mostra desta UC poupa a ida e volta que a primeira gravação pedia (`reconciliarPrimeiraTentativa`).
                    const naLista = ciclo.leiturasPrimeira?.get(nome)?.lida ? null : await comPasso(`[${nome}] ler a lista`, () => turmasNaLista(page, uc)).catch(() => null);
                    ciclo.listaDaRonda = typeof naLista === 'string' ? { uc: nome, texto: naLista } : null;

                    const ateHMs = esperaPelaAbertura({ faltaMs: alvoMs - (agora() + offsetMs), incertezaMs, voltaMs });
                    if (ateHMs > 0) {
                        // R554: esta visita ainda trazia a página fechada, e a seguinte saía tarde. Espera-se na lista, com a UC mais importante à frente.
                        if (nome !== pendentes.keys().next().value) { aEsperaDeH = true; break; }
                        log(`  Faltam ${ateHMs} ms para a abertura: à espera na lista, com ${nome} pronta a pedir.`);
                        await esperar(ateHMs);
                        darSinal();
                        if (sinalAbort?.aborted) break;
                    }

                    const pedidaEm = performance.now();
                    vivo.etapa(nome, 'abrir');
                    if (!(await comPasso(`[${nome}] abrir a página`, () => entrarNaPaginaDaUC(page, uc, log)))) {
                        log(`  [${nome}] UC fora da lista nesta ronda — a tentar de novo na próxima.`);
                        ultimoMotivo.set(nome, 'UC não encontrada na lista (confirma o nome exato em config.json se isto persistir)');
                        vigiaDoSite.observar(nome, 'site');
                        await guardarScreenshot(page, `${nome}-nao-encontrada`).catch(() => {});
                        continue;
                    }

                    const estadoPagina = await comPasso(`[${nome}] ver a página`, () => classificarEstadoPagina(page));
                    if (estadoPagina !== 'inscricoes_abertas') vigiaDoSite.observar(nome, ESTADOS_QUE_O_BOT_ENTENDE.has(estadoPagina) ? 'neutro' : 'site');
                    if (estadoPagina === 'inscricoes_abertas') {
                        houveAbertas = true;
                        latencia?.marcarAberta(nome);
                        const resultado = await comPasso(`[${nome}] inscrever`, () => executarInscricao(page, uc, log, config, ciclo));
                        fecharResultado(ciclo, resultado);
                        vigiaDoSite.observar(nome, resultado.sucesso || resultado.desistir ? 'progresso' : 'site');
                        if (resultado.sucesso) {
                            resultados.push({ ...resultado, ...depoisDaAbertura(alvoMs, agora() + offsetMs) }); // R557
                            enviarPushSemAguardar(config, `Inscrição concluída: ${resultado.uc}`, `Inscrição confirmada na turma ${resultado.turma}${resultado.simulado ? ' (simulação)' : ''}.`, log);
                            pendentes.delete(nome);
                        } else if (resultado.desistir) {
                            log(`  [${nome}] A desistir desta UC: ${resultado.motivo}.`);
                            resultados.push(resultado);
                            pendentes.delete(nome);
                            await alertarUmaVez(`desistir-${nome}`, `sniper: confirma à mão — ${nome}`, `${resultado.motivo}\nSe ainda não estiveres inscrito, faz à mão: ${planoManual([uc])}`, log);
                        } else {
                            ultimoMotivo.set(nome, resultado.motivo);
                        }
                        if (fechadasAntes > 0 && !recomecou) { recomecou = recomecar = true; break; }
                    } else if (estadoPagina === 'inscricoes_fechadas') {
                        fechadasAntes++;
                        vivo.etapa(nome, 'fechada');
                        visitaEm = pedidaEm;
                        log(`  [${nome}] Inscrições ainda fechadas.`);
                        ultimoMotivo.set(nome, 'inscrições ainda fechadas');
                    } else if (estadoPagina === 'sessao_expirada') {
                        log(`  [${nome}] Sessão expirada detetada na página da UC.`);
                        ultimoMotivo.set(nome, 'sessão expirada');
                    } else if (estadoPagina === 'servico_indisponivel') {
                        const porque = estadoHttpDaPagina(page) === 429 ? 'demasiados pedidos ao site (HTTP 429)' : 'servidor indisponível (HTTP 503/manutenção)';
                        log(`  [${nome}] ${porque[0].toUpperCase()}${porque.slice(1)}.`);
                        ultimoMotivo.set(nome, porque);
                    } else if (estadoPagina === 'multiplos_separadores') {
                        log(`  [${nome}] A aplicação avisa que existem múltiplos separadores abertos.`);
                        ultimoMotivo.set(nome, 'aviso de múltiplos separadores');
                    } else {
                        log(`  [${nome}] Estado da página desconhecido: as inscrições podem não estar fechadas.`);
                        ultimoMotivo.set(nome, 'estado da página desconhecido');
                    }
                } catch (err) {
                    if (sinalAbort?.aborted) {
                        log(`  [${nome}] Operação interrompida durante o shutdown; o progresso já gravado foi preservado.`);
                        break;
                    }
                    if (/** @type {any} */ (err).fatal) throw err;
                    if (foiPausaPedida(err)) { // o que o site pediu não é uma falha: espera-se no princípio da vez seguinte
                        ultimoMotivo.set(nome, /** @type {Error} */ (err).message);
                        vigiaDoSite.observar(nome, 'neutro');
                        continue;
                    }
                    const categoria = classificarErro(err);
                    log(`  [${nome}] ERRO (${categoria}) nesta ronda: ${/** @type {Error} */ (err).message} — a tentar de novo...`);
                    const semPagina = ficouPreso(err) || paginaMorta(page, err);
                    if (!semPagina) await comLimite(Promise.resolve(guardarScreenshot(page, `${nome}-ERRO`)), 3000, 'a captura').catch(() => {});
                    // R546: uma página que não respondeu a tempo pode ter um pedido pendurado, que prendia tudo o que se lhe pedisse a seguir. Abre-se outra.
                    if (semPagina || /** @type {any} */ (err).name === 'TimeoutError') await paginaNova(err);
                    ultimoMotivo.set(nome, `${categoria}: ${/** @type {Error} */ (err).message}`);
                    vigiaDoSite.observar(nome, 'site');
                }
            }

            if (aEsperaDeH) continue;
            if (recomecar) {
                log('  As inscrições abriram a meio da volta: recomeça pelas primeiras da lista.');
                continue;
            }

            if (vigiaDoSite.fimDaRonda([...pendentes.keys()])) {
                log('  ALERTA: nenhuma UC avança e as páginas não são as que o bot conhece; o site pode ter mudado. O sniper continua a tentar.');
                await alertarUmaVez('site-mudou', 'sniper: o site pode ter mudado — faz à mão já',
                    `Há ${Math.round(alertaDoSiteMs / 1000)} s que nenhuma UC avança. Entra no InforEstudante e inscreve-te à mão, por esta ordem:\n${planoManual([...pendentes.values()])}\nO bot continua a tentar.`, log);
            }
            if (pendentes.size > 0 && performance.now() - inicio < timeoutEsperaMs) {
                const pausaMs = pausaDaRonda({ restanteMs: timeoutEsperaMs - (performance.now() - inicio), agoraMs: agora() + offsetMs, alvoMs, houveAbertas, janelaAntesMs, ritmoMs: ritmo?.pausaMs() }); // R526: janela calibrada; B3: curta na abertura, nunca para lá do limite global
                if (pausaMs > 0) await esperar(pausaMs);
            }
        }

        for (const [nome] of pendentes) {
            const resultado = {
                uc: nome,
                turma: null,
                sucesso: false,
                motivo: sinalAbort?.aborted ? `interrompido por ${sinalAbort.reason || 'sinal do sistema'}` : (ultimoMotivo.get(nome) || 'tempo limite global esgotado')
            };
            fecharSemSucesso(ciclo, resultado);
            resultados.push(resultado);
        }
        if (verConflitosNoFim && ciclo.conflitosPorVer?.length && !sinalAbort?.aborted) await comLimite(verConflitosNoFim(page, ciclo, config, log), LIMITE_DOS_CONFLITOS_MS, 'os conflitos de horário').catch(err => log(`  Não foi possível ver os conflitos de horário: ${err.message}`));

        return resultados;
    }
    return processarTodasSequencialmente;
}

module.exports = { criarCiclo, recuperarSessaoSeNecessario, configurarTimeoutDaPagina, PARADO_MS };
