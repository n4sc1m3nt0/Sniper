/**
 * Agendador: lê "diaExecucao" + "horaExecucao" do config.json, espera até
 * esse instante e depois arranca src/inscrever.js — com reinício automático
 * se o processo rebentar por completo (não uma UC isolada, mas um crash
 * geral: browser fechado inesperadamente, falha de rede grave, etc.).
 *
 * Uso no dia: correr isto bastante antes da hora prevista, e deixar o
 * portátil ligado, sem suspender (ver nota sobre "caffeinate" no plano).
 *
 *   node src/agendar.js
 */
const { melhorSincronizacao, janelaAntesMs } = require('./calibracao');
const fs = require('fs');
const { spawn } = require('node:child_process');
const { lerConfig } = require('./config');
const { planearCiclos, envDoCiclo, executarCiclos } = require('./ciclos');
const { adquirirLock, tomarSessao } = require('./lock');
const { rodarLogSeGrande } = require('./rotacaoLog');
const { anexarPrivado } = require('./escritaPrivada');
const { sincronizarRelogioServidor } = require('./relogio');
const { executarPontosDeControlo, executarVerificacoesDetalhe, verificarComPush, PONTOS } = require('./pontosControlo');
const { criarEstadoAgendador } = require('./estadoAgendador');
const { modoDeGravacao } = require('./modo');
const { enviarPush } = require('./notificacoes');
const { esperarCondicoesDeArranque } = require('./esperaArranque');
const { inspecionarHost, saltoRelogioExcede } = require('./hostGuard');
const { criarHeartbeat } = require('./heartbeat');
const { performance } = require('node:perf_hooks');
const { esperarComVigiaDiaria, vigiarComBrowser } = require('./vigiaDiaria');
const { planoManual } = require('./alertaDoSite');
const { lerVersaoNoDisco, criarVigiaDaVersao } = require('./versaoNoDisco');

const MAX_TENTATIVAS = 3;
const ESPERA_ENTRE_TENTATIVAS_MS = 5000;

function carregarConfig() {
    return lerConfig();
}

/** O alvo do primeiro ciclo (o de abertura mais cedo). I5a-2b (D207): com datas por UC há vários ciclos (`src/ciclos.js`); sem elas, o par global, como sempre. */
/** @param {any} config o `config.json` já validado por `lerConfig` */
function calcularAlvo(config) {
    return planearCiclos(config)[0].alvo;
}

/**
 * Cria a função de registo: escreve a linha (com data) no ficheiro e, se
 * houver, na `saida` injetada. O núcleo nunca escreve no terminal por si.
 * @param {{ ficheiro?: string, saida?: (linha: string) => void }} [opcoes]
 */
function criarLog({ ficheiro = 'agendador.log', saida = () => {} } = {}) {
    return (/** @type {unknown[]} */ ...args) => {
        const linha = `${new Date().toISOString()} ${args.join(' ')}`;
        saida(linha);
        anexarPrivado(ficheiro, linha + '\n');
    };
}

/** Beta B1 (decisão 1, R440): sem `warmupMinutos`, o browser abre e entra 5 minutos antes de H (o README sempre o disse). */
const AQUECIMENTO_POR_OMISSAO_MIN = 5;

/** @param {{ warmupMinutos?: number | string }} config */
function minutosDeAquecimento(config) {
    return config.warmupMinutos === undefined ? AQUECIMENTO_POR_OMISSAO_MIN : Number(config.warmupMinutos);
}

/** R473 (decisão 3 da R471): com a hora H a mais de uma hora, a linha «Faltam» escreve-se só a cada `INTERVALO_DA_CONTAGEM_LONGE_MS` (a verificação continua de 30 em 30 s). */
const INTERVALO_DA_CONTAGEM_LONGE_MS = 30 * 60_000;
const CONTAGEM_LONGE_A_PARTIR_DE_MS = 60 * 60_000;

/**
 * @param {Date} alvo
 * @param {number} [offsetServidorMs]
 * @param {{ agora?: () => number, monotono?: () => number, toleranciaSaltoMs?: number, log?: (...args: unknown[]) => void, dormir?: (ms: number) => Promise<unknown> }} [opcoes]
 */
async function esperarAte(alvo, offsetServidorMs = 0, { agora = Date.now, monotono = () => performance.now(), toleranciaSaltoMs = 5000, log = (/** @type {unknown[]} */ ..._args) => {}, dormir = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms)) } = {}) {
    let ultimaLinhaMono = -Infinity;
    while (true) {
        const paredeInicio = agora();
        const monotonoInicio = monotono();
        const faltamMs = alvo.getTime() - (paredeInicio + offsetServidorMs);

        if (faltamMs <= 0) return;

        if (faltamMs > 60_000) {
            const longe = faltamMs > CONTAGEM_LONGE_A_PARTIR_DE_MS;
            if (!longe || monotonoInicio - ultimaLinhaMono >= INTERVALO_DA_CONTAGEM_LONGE_MS) {
                log(`Faltam ${(faltamMs / 60000).toFixed(1)} minutos. A verificar de novo em 30s...`);
                ultimaLinhaMono = monotonoInicio;
            }
            await dormir(30_000);
        } else {
            log(`Faltam ${(faltamMs / 1000).toFixed(1)} segundos...`);
            await dormir(Math.min(1000, faltamMs));
        }
        if (saltoRelogioExcede(paredeInicio, agora(), monotonoInicio, monotono(), toleranciaSaltoMs)) {
            throw new Error('Salto do relógio detetado durante a espera; agendador interrompido por segurança.');
        }
    }
}

/**
 * @param {NodeJS.ReadableStream} stream
 * @param {'stdout' | 'stderr'} tipo
 * @param {string} ficheiroLog
 * @param {{ log: (texto: string) => void, error: (texto: string) => void }} terminal
 */
function encaminharFluxo(stream, tipo, ficheiroLog, terminal) {
    let pendente = '';
    const escreverLinha = (/** @type {string} */ linha) => {
        const texto = linha.replace(/\r$/, '');
        if (tipo === 'stderr') terminal.error(texto);
        else terminal.log(texto);
        anexarPrivado(ficheiroLog, `${texto}\n`);
    };

    stream.setEncoding('utf8');
    stream.on('data', (/** @type {string} */ bloco) => {
        pendente += bloco;
        const linhas = pendente.split('\n');
        pendente = /** @type {string} */ (linhas.pop());
        for (const linha of linhas) escreverLinha(linha);
    });
    stream.on('end', () => {
        if (pendente) escreverLinha(pendente);
        pendente = '';
    });
}

function correrInscrever({ spawnFn = spawn, ficheiroLog = 'agendador.log', terminal = { log: (/** @type {string} */ _texto) => {}, error: (/** @type {string} */ _texto) => {} }, env = process.env } = {}) {
    return new Promise(resolve => {
        /** @type {Error | null} */
        let erroArranque = null;
        const filho = spawnFn(process.execPath, ['src/inscrever.js'], {
            stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...process.env, ...env }
        });
        encaminharFluxo(filho.stdout, 'stdout', ficheiroLog, terminal);
        encaminharFluxo(filho.stderr, 'stderr', ficheiroLog, terminal);
        filho.on('error', erro => { erroArranque = erro; });
        filho.on('close', (codigo, sinal) => {
            if (erroArranque) resolve({ ok: false, erro: erroArranque.message });
            else if (sinal) resolve({ ok: false, erro: `processo terminou com sinal ${sinal}` });
            else if (codigo !== 0) resolve({ ok: false, erro: `processo terminou com código ${codigo}` });
            else resolve({ ok: true });
        });
    });
}

/**
 * C5.4d (AN-B5): liberta a sessão da conta e o lock do agendador em dois `try` independentes; se a sessão falhar o lock liberta-se na mesma.
 * Nunca lança: cada falha diz-se por `erro`, e «libertado» só se escreve quando o lock se libertou.
 * @param {{ libertarSessao: () => void, libertarLock: () => void, log: (t: string) => void, erro: (t: string) => void }} pedido
 */
function libertarSessaoELock({ libertarSessao, libertarLock, log, erro }) {
    try {
        libertarSessao();
    } catch (err) {
        erro(`Não consegui libertar a sessão da conta: ${/** @type {Error} */ (err).message}`);
    }
    try {
        libertarLock();
        log('Lock do agendador libertado.');
    } catch (err) {
        erro(`Não consegui libertar o lock ${process.env.AGENDADOR_LOCK_PATH || './agendador.lock'}: ${/** @type {Error} */ (err).message}`);
    }
}

/**
 * @param {{ saida?: (linha: string) => void, erro?: (texto: string) => void, terminal?: { log: (texto: string) => void, error: (texto: string) => void } }} [opcoes]
 *   `saida`/`erro`/`terminal`: para onde vai o que o agendador diz (a camada fina passa o console).
 */
async function main({ saida = () => {}, erro = () => {}, terminal } = {}) {
    const log = criarLog({ saida });
    // A leitura e a validação acontecem antes do cálculo e antes de esperar.
    const config = carregarConfig();
    const alvo = calcularAlvo(config);
    const ciclos = planearCiclos(config); // I5a-2b (D207): um ciclo por abertura; sem datas por UC é um só, com todas as UCs
    const libertarLock = adquirirLock();
    // C5.1a (N1): a sessão da conta; o filho `inscrever` passa com o token (SESSAO_TOKEN), qualquer outro processo é recusado.
    let libertarSessao;
    try { libertarSessao = tomarSessao('agendar'); } catch (err) { libertarLock(); throw err; }
    // C4.1: com o lock na mão (uma 2.ª instância não chega aqui) e antes da 1.ª linha do registo.
    rodarLogSeGrande('agendador.log');
    let sucesso = false;
    // R151 (D134): canal de saída para a CLI; nunca lança e nunca muda o fluxo (ver src/estadoAgendador.js).
    const estadoAgendador = criarEstadoAgendador();
    const prontidao = new Map();
    const pontosFeitos = new Set();
    const marcarProntidao = (/** @type {string} */ nome, /** @type {boolean} */ ok) => {
        prontidao.set(nome, ok);
        estadoAgendador.atualizar({ prontidao: [...prontidao].map(([n, o]) => ({ nome: n, ok: o })) });
    };
    const simulado = modoDeGravacao(process.env.DRY_RUN).simular;
    // R475 (D399): a versão com que arrancou; em cada ponto de controlo compara-se com a do disco (ver src/versaoNoDisco.js).
    const versaoDoArranque = lerVersaoNoDisco();
    estadoAgendador.atualizar({ fase: 'arranque', modo: simulado ? 'simulacao' : 'gravacao', horaH: alvo.toISOString(), versaoApp: versaoDoArranque });

    /**
     * Um ciclo por abertura (I5a-2b, D207): espera, pontos de controlo, aquecimento e `inscrever` só com as UCs do ciclo. Devolve se o `inscrever` terminou bem.
     * Cada ciclo tem o seu monitor (heartbeat) e os seus pontos; o lock e o estado do agendador são os do `main`. Os ciclos a seguir ao primeiro só começam
     * 65 minutos antes da sua abertura, para o relógio do servidor e o computador se verificarem de novo perto da hora, e não dias antes.
     * @param {import('./ciclos').Ciclo} ciclo @param {number} indice @param {number} total
     */
    const correrCiclo = async (ciclo, indice, total) => {
        const alvo = ciclo.alvo;
        const heartbeat = criarHeartbeat({ log: texto => log(texto) });
        let monitorAtivo = false;
        let monitorPronto = false;
        let cicloOk = false;
        pontosFeitos.clear();
        estadoAgendador.atualizar({ fase: 'arranque', horaH: alvo.toISOString() });
        try {
            if (indice > 0) {
                log(`Ciclo ${indice + 1}/${total}: a esperar até 65 minutos antes de ${alvo.toISOString()}.`);
                await esperarAte(new Date(alvo.getTime() - 65 * 60_000), 0, { log });
            }
            if (ciclo.ucs) log(`Ciclo ${indice + 1}/${total}: alvo de execução ${alvo.toISOString()}, UCs: ${ciclo.ucs.join(', ')}.`);
            else log(`Alvo de execução: ${alvo.toISOString()} (${config.diaExecucao} ${config.horaExecucao})`);

            // Beta C4 (decisão 11): as UCs do ciclo, para o plano manual dos pushes que pedem «faz à mão».
            const ucsDoCiclo = ciclo.ucs ? config.unidadesCurriculares.filter((/** @type {any} */ uc) => /** @type {string[]} */ (ciclo.ucs).includes(uc.nome)) : config.unidadesCurriculares;
            const baseUrl = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt/nonio/';
            // A2 (D70): se faltar algo à partida (corrente, rede, relógio do servidor...), espera e repete a
            // verificação até T-60, com um único push, em vez de sair em silêncio (ver src/esperaArranque.js).
            const prefixoModo = `${modoDeGravacao(process.env.DRY_RUN).simular ? 'SIMULAÇÃO' : 'GRAVAÇÃO REAL'} · `;
            const vigiaDaVersao = criarVigiaDaVersao({
                versaoDoArranque,
                avisar: (titulo, corpo) => enviarPush(config, `${prefixoModo}${titulo}`, corpo, texto => log(texto)),
                log: texto => log(texto),
                atualizarEstado: parcial => estadoAgendador.atualizar(parcial)
            });
            const arranque = await esperarCondicoesDeArranque({
                prazoMs: alvo.getTime() - 60 * 60_000,
                sincronizar: () => sincronizarRelogioServidor(baseUrl),
                inspecionar: opcoes => inspecionarHost(opcoes),
                avisar: (faltas, prazoMs) => enviarPush(config, `${prefixoModo}sniper: à espera de condições`,
                    `Falta: ${faltas.join('; ')}. O agendador repete a verificação a cada minuto até ${new Date(prazoMs).toISOString()} (T-60); se continuar assim, não se inscreve.`,
                    texto => log(texto)),
                avisarDesistencia: faltas => enviarPush(config, `${prefixoModo}sniper: VERMELHO, não vai inscrever`,
                    `Falta: ${faltas.join('; ')}. O agendador desistiu em T-60 e não se inscreve. Resolve e arranca-o de novo, ou faz à mão à hora H, por esta ordem:\n${planoManual(ucsDoCiclo)}`,
                    texto => log(texto)),
                log: texto => log(texto)
            });
            const sincronizacao = arranque.sincronizacao;
            const sincronizacoes = [sincronizacao]; // R526 (item 9): todas as medidas do relógio; a melhor vai para o inscrever
            const offsetServidorMs = sincronizacao.sincronizado ? sincronizacao.offsetMs : 0;
            estadoAgendador.atualizar({ fase: 'espera', desvioRelogioMs: offsetServidorMs });
            marcarProntidao('Rede e relógio', sincronizacao.sincronizado);
            if (sincronizacao.sincronizado) {
                log(`Relógio alinhado pelo cabeçalho Date do servidor (offset ${offsetServidorMs} ms ± ${sincronizacao.incertezaMs ?? '?'} ms).`);
            } else {
                log(`NO-GO: relógio do servidor indisponível (${sincronizacao.motivo}); agendador interrompido.`);
                return false;
            }

            const host = arranque.host;
            marcarProntidao('Computador', host.ok);
            for (const verificacao of host.verificacoes) log(`[${verificacao.ok ? 'OK' : 'FALHA'}] Host — ${verificacao.nome}: ${verificacao.detalhe}`);
            if (!host.ok) {
                log('NO-GO: host sem condições seguras; inscrição não iniciada.');
                return false;
            }

            // C3 (decisão 10, R449): enquanto espera, de D-14 até 2 h antes de T-65, uma leitura por dia das páginas das UCs do ciclo
            // (só leitura, neste processo e nesta sessão); push só com o que é novo. `VIGIA_DIARIA=false` desliga-a.
            if (process.env.VIGIA_DIARIA !== 'false') {
                await esperarComVigiaDiaria({
                    alvoMs: alvo.getTime(), ateMs: alvo.getTime() - 65 * 60_000,
                    agora: () => Date.now() + offsetServidorMs,
                    esperarAte: ms => esperarAte(new Date(ms), offsetServidorMs, { log }),
                    vigiar: () => vigiarComBrowser(config.unidadesCurriculares, { nomes: ciclo.ucs, log: texto => log(texto) }),
                    avisar: (titulo, corpo) => enviarPush(config, `${prefixoModo}${titulo}`, corpo, texto => log(texto)),
                    log: texto => log(texto)
                });
            }

            const warmupMinutos = minutosDeAquecimento(config);
            const instanteWarmup = new Date(alvo.getTime() - warmupMinutos * 60_000);
            log(`Aquecimento ${warmupMinutos > 0 ? `${warmupMinutos} minutos antes` : 'desativado'}.`);

            const semaforo = await executarPontosDeControlo({
                alvo: alvo.getTime(), offsetServidorMs,
                esperarAte: async instante => esperarAte(new Date(instante), offsetServidorMs, { log }),
                antesDoPonto: async ponto => {
                    if (ponto !== 'T-60') return true;
                    const inicioMonitor = await heartbeat.iniciar();
                    monitorAtivo = inicioMonitor.ok;
                    monitorPronto = inicioMonitor.ok;
                    if (!inicioMonitor.ok) log(`NO-GO: heartbeat indisponível (${inicioMonitor.motivo}); inscrição bloqueada.`);
                    return true;
                },
                verificar: async ponto => {
                    estadoAgendador.atualizar({ fase: 'pontos', pontoAtual: ponto });
                    await vigiaDaVersao.verificar(ponto); // R475: só avisa; não muda o veredicto do ponto
                    const redeAtual = await sincronizarRelogioServidor(baseUrl);
                    sincronizacoes.push(redeAtual);
                    const estadoHost = inspecionarHost({ redeOk: redeAtual.sincronizado });
                    for (const verificacao of estadoHost.verificacoes) log(`[${verificacao.ok ? 'OK' : 'FALHA'}] Host ${ponto} — ${verificacao.nome}: ${verificacao.detalhe}`);
                    marcarProntidao('Rede e relógio', redeAtual.sincronizado);
                    marcarProntidao('Computador', estadoHost.ok);
                    marcarProntidao('Monitor e avisos', monitorPronto);
                    const verde = await verificarComPush(ponto, { config, modo: modoDeGravacao(process.env.DRY_RUN), ucs: ucsDoCiclo, verificar: async () => {
                        if (!(monitorPronto && estadoHost.ok)) return false;
                        const detalhe = await executarVerificacoesDetalhe();
                        for (const verificacao of detalhe.verificacoes) marcarProntidao(verificacao.nome, verificacao.ok);
                        return detalhe.ok;
                    } });
                    if (verde) pontosFeitos.add(ponto);
                    estadoAgendador.atualizar({ pontos: PONTOS.map(([nome]) => ({ nome, feito: pontosFeitos.has(nome) })) });
                    return verde;
                },
                notificar: async () => true
            });
            if (!semaforo.ok) {
                log(`NO-GO em ${semaforo.ponto}: ${semaforo.motivo}. Inscrição não iniciada.`);
                return false;
            }

            await esperarAte(instanteWarmup, offsetServidorMs, { log });

            log(warmupMinutos > 0 ? 'A iniciar o aquecimento do browser e da sessão...' : 'Hora atingida! A correr src/inscrever.js...');

            estadoAgendador.atualizar({ fase: 'inscrever' });
            const calibrada = melhorSincronizacao(sincronizacoes) ?? sincronizacao; // R526 (item 9)
            const offsetDoDisparo = calibrada.sincronizado ? calibrada.offsetMs : offsetServidorMs;
            log(`Disparo calibrado: offset ${offsetDoDisparo} ms ± ${calibrada.incertezaMs ?? '?'} ms (a melhor de ${sincronizacoes.length} medidas); as rondas começam ${janelaAntesMs(Number(calibrada.incertezaMs)) / 1000} s antes de H.`);
            for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
                const resultado = await correrInscrever({ terminal, env: { ...envDoCiclo({ alvo, ucs: ciclo.ucs, offsetServidorMs: offsetDoDisparo, keepAliveSegundos: config.keepAliveSegundos, ...(Number.isFinite(calibrada.incertezaMs) ? { incertezaMs: calibrada.incertezaMs } : {}) }), SESSAO_TOKEN: libertarSessao.token } });
                if (resultado.ok) {
                    cicloOk = true;
                    log('inscrever.js terminou normalmente.');
                    return true;
                }
                log(`inscrever.js rebentou por completo (tentativa ${tentativa}/${MAX_TENTATIVAS}): ${resultado.erro}`);
                if (tentativa < MAX_TENTATIVAS) {
                    await new Promise(r => setTimeout(r, ESPERA_ENTRE_TENTATIVAS_MS));
                }
            }

            log(`Desisti depois de ${MAX_TENTATIVAS} tentativas. Vê "agendador.log" e a pasta screenshots/.`);
            await enviarPush(config, `${prefixoModo}sniper: o bot parou — faz à mão já`, `O inscrever rebentou ${MAX_TENTATIVAS} vezes e o agendador desistiu. Entra no InforEstudante e inscreve-te à mão, por esta ordem:\n${planoManual(ucsDoCiclo)}`, texto => log(texto));
        } finally {
            if (monitorAtivo) {
                const resultadoHeartbeat = await heartbeat.terminar(cicloOk);
                if (!resultadoHeartbeat.ok) log(`Heartbeat terminou com aviso: ${resultadoHeartbeat.motivo}.`);
            }
        }
        return cicloOk;
    };

    try {
        log(`Lock do agendador adquirido. PID ${process.pid}.`);
        log(`Versão ${versaoDoArranque ?? 'desconhecida'}.`);
        const resultado = await executarCiclos({ ciclos, executar: correrCiclo, janelaMs: Number(config.timeoutEsperaMinutos || 20) * 60_000, log });
        sucesso = resultado.ok;
    } finally {
        estadoAgendador.atualizar({ fase: sucesso ? 'terminado' : 'parado' });
        libertarSessaoELock({ libertarSessao, libertarLock, log, erro });
    }
}

if (require.main === module) {
    try { require('dotenv').config(); } catch (_) { /* variáveis podem vir do ambiente */ }
    main({ saida: linha => console.log(linha), erro: texto => console.error(texto), terminal: console }).catch(err => {
        console.error('Erro fatal no agendador:', err);
        process.exit(1);
    });
}

module.exports = { minutosDeAquecimento, AQUECIMENTO_POR_OMISSAO_MIN, INTERVALO_DA_CONTAGEM_LONGE_MS, carregarConfig, calcularAlvo, criarLog, esperarAte, encaminharFluxo, correrInscrever, libertarSessaoELock, main };
