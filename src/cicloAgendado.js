'use strict';
/**
 * R545 (D470): um ciclo do agendador, de uma abertura: esperar, verificar, aquecer e inscrever.
 *
 * A regra deste ficheiro: **nada desiste antes do fim da janela**. Da R252 à R544, uma verificação falhada, um aviso que não chegava ou um
 * agendador arrancado tarde cancelavam a inscrição, e perdia-se a vaga de certeza para evitar um risco que o `inscrever` já trata: na dúvida não
 * grava, e reconcilia com a lista antes de gravar outra vez. Aqui o que falha diz-se, repete-se, e à hora H tenta-se na mesma.
 * Só três coisas param um ciclo: um sistema sem guarda do computador, o site recusar a palavra-passe (repeti-la pode bloquear a conta; se a mudares,
 * volta a tentar) e o fim da janela.
 */
const fs = require('node:fs');
const { melhorSincronizacao, janelaAntesMs } = require('./calibracao');
const { envDoCiclo } = require('./ciclos');
const { sincronizarRelogioServidor } = require('./relogio');
const { executarPontosDeControlo, executarVerificacoesDetalhe, avisarPonto, PONTOS, TEMPOS } = require('./pontosControlo');
const { modoDeGravacao } = require('./modo');
const { enviarPush } = require('./notificacoes');
const { esperarCondicoesDeArranque } = require('./esperaArranque');
const { inspecionarHost } = require('./hostGuard');
const { criarHeartbeat } = require('./heartbeat');
const { esperarComVigiaDiaria, vigiarComBrowser, MARGEM_MS } = require('./vigiaDiaria');
const { planoManual } = require('./alertaDoSite');
const { criarVigiaDaVersao } = require('./versaoNoDisco');
const { correrInscrever, CODIGO_FICARAM_POR_INSCREVER } = require('./correrInscrever');
const { anotarFilhoDaSessao } = require('./lock');
const { caminhoDoNode } = require('./caminhoDoNode');
const { CODIGO_LOGIN_RECUSADO } = require('./login');
const { carregarEstado, resultadoConcluido } = require('./estado');
const { criarVigiaDoSalto, TOLERANCIA_MS } = require('./saltoDoRelogio');

const MIN = 60_000;
/** Quem chega depois da janela (o Mac esteve desligado à hora H) ainda tenta este tempo: podem sobrar vagas. */
const TEMPO_DE_QUEM_CHEGA_TARDE_MS = 5 * MIN;
/** Uma abertura acaba de tentar antes da seguinte, para esta aquecer a horas. */
const FOLGA_DA_ABERTURA_SEGUINTE_MS = 3 * MIN;
/** Sem nenhuma medida do relógio do servidor não se sabe a hora dele: as rondas começam o mais cedo que a janela deixa. */
const INCERTEZA_SEM_MEDIDA_MS = 5000;
/** Beta B1 (decisão 1, R440): sem `warmupMinutos`, o browser abre e entra 5 minutos antes de H (o README sempre o disse). */
const AQUECIMENTO_POR_OMISSAO_MIN = 5;

/** @param {{ warmupMinutos?: number | string }} config */
function minutosDeAquecimento(config) {
    return config.warmupMinutos === undefined ? AQUECIMENTO_POR_OMISSAO_MIN : Number(config.warmupMinutos);
}

/**
 * Até quando se tenta: a janela do config depois de H; quem chega tarde tem pelo menos 5 minutos; e nunca por cima da abertura seguinte.
 * @param {{ alvoMs: number, janelaMs: number, agoraMs: number, proximoAlvoMs?: number | null }} pedido
 */
function fimDoCiclo({ alvoMs, janelaMs, agoraMs, proximoAlvoMs = null }) {
    const fim = agoraMs > alvoMs ? Math.max(alvoMs + janelaMs, agoraMs + TEMPO_DE_QUEM_CHEGA_TARDE_MS) : alvoMs + janelaMs;
    return proximoAlvoMs === null ? fim : Math.min(fim, Math.max(proximoAlvoMs - FOLGA_DA_ABERTURA_SEGUINTE_MS, alvoMs + MIN));
}

/**
 * Quanto esperar antes de lançar o `inscrever` outra vez. Longe de H a pausa cresce até 1 minuto (o site pode estar em manutenção); a 30 s de H e no
 * minuto a seguir é curta, que é quando cada segundo conta.
 * @param {{ faltaMs: number, seguidas: number }} pedido `faltaMs`: até H (negativo depois)
 */
function pausaAntesDeRelancar({ faltaMs, seguidas }) {
    if (faltaMs > 30_000) return Math.min(5000 * 2 ** (seguidas - 1), MIN, faltaMs - 30_000 + 1000);
    return faltaMs > -MIN ? 2000 : Math.min(15_000, 4000 + 1000 * seguidas);
}

/** As credenciais que estão agora no `.env`: o dono pode tê-las corrigido depois de o agendador arrancar. Sem ficheiro, ou sem elas, fica o ambiente de arranque. @returns {Record<string, string>} */
function credenciaisDoDisco(caminho = '.env') {
    try {
        const { INFORESTUDANTE_USER: utilizador, INFORESTUDANTE_PASS: password } = require('dotenv').parse(fs.readFileSync(caminho));
        return utilizador && password ? { INFORESTUDANTE_USER: utilizador, INFORESTUDANTE_PASS: password } : {};
    } catch (_) { return {}; }
}

/**
 * @param {{ config: any, ciclo: import('./ciclos').Ciclo, indice: number, total: number, proximoAlvoMs?: number | null, log: (texto: string) => void,
 *   terminal?: { log: (texto: string) => void, error: (texto: string) => void }, estadoAgendador: { atualizar: (parcial: Record<string, any>) => unknown },
 *   tokenDaSessao?: string, versaoDoArranque: string | null, esperarAte: typeof import('./agendar').esperarAte, passarOTempo?: (ateMs: number) => Promise<unknown>, dormir?: (ms: number) => Promise<unknown> }} pedido
 *   `passarOTempo` (R547): entre duas aberturas, o que se faz até ao instante dado (procurar vaga nas UCs da anterior)
 * @returns {Promise<boolean>} se o `inscrever` terminou bem
 */
async function correrCiclo({ config, ciclo, indice, total, proximoAlvoMs = null, log, terminal, estadoAgendador, tokenDaSessao, versaoDoArranque, esperarAte, passarOTempo = async () => {}, dormir = ms => new Promise(r => setTimeout(r, ms)) }) {
    const { alvo } = ciclo;
    const alvoMs = alvo.getTime();
    const janelaMs = Number(process.env.TIMEOUT_ESPERA_MS) || Number(config.timeoutEsperaMinutos || 20) * MIN;
    const modo = modoDeGravacao(process.env.DRY_RUN);
    const prefixoModo = `${modo.simular ? 'SIMULAÇÃO' : 'GRAVAÇÃO REAL'} · `;
    // Beta C4 (decisão 11): as UCs do ciclo, para o plano manual dos pushes que pedem «faz à mão».
    const ucsDoCiclo = ciclo.ucs ? config.unidadesCurriculares.filter((/** @type {any} */ uc) => /** @type {string[]} */ (ciclo.ucs).includes(uc.nome)) : config.unidadesCurriculares;
    const baseUrl = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt/nonio/';
    const avisar = (/** @type {string} */ titulo, /** @type {string} */ corpo) => enviarPush(config, `${prefixoModo}${titulo}`, corpo, texto => log(texto)).catch(() => false);

    // ---------- o que se marca para a CLI ----------
    /** @type {Map<string, boolean>} */
    const prontidao = new Map();
    /** @type {Set<string>} */
    const pontosFeitos = new Set();
    const marcarProntidao = (/** @type {string} */ nome, /** @type {boolean} */ ok) => {
        prontidao.set(nome, ok);
        estadoAgendador.atualizar({ prontidao: [...prontidao].map(([n, o]) => ({ nome: n, ok: o })) });
    };

    /** @type {Map<string, { nome: string, ok: boolean, detalhe?: string, em: string }>} */
    const vistas = new Map();
    /** R567: o que cada verificação viu, e quando. @param {{ nome: string, ok: boolean, detalhe?: string }[]} novas */
    const marcarVerificacoes = novas => {
        for (const { nome, ok, detalhe } of novas) vistas.set(nome, { nome, ok, ...(detalhe ? { detalhe } : {}), em: new Date().toISOString() });
        estadoAgendador.atualizar({ verificacoes: [...vistas.values()] });
    };

    // ---------- o relógio do servidor ----------
    /** @type {import('./esperaArranque').Sincronizacao[]} */
    const sincronizacoes = []; // R526 (item 9): todas as medidas do relógio; a melhor vai para o inscrever
    const vigiaDoSalto = criarVigiaDoSalto();
    const medirRelogio = async () => {
        const redeAtual = await sincronizarRelogioServidor(baseUrl);
        if (redeAtual.sincronizado) {
            sincronizacoes.push(redeAtual);
            const melhor = melhorSincronizacao(sincronizacoes);
            estadoAgendador.atualizar({ desvioRelogioMs: melhor?.offsetMs, incertezaRelogioMs: melhor?.incertezaMs, relogioEm: new Date().toISOString() });
        }
        return redeAtual;
    };
    const offsetServidorMs = () => melhorSincronizacao(sincronizacoes)?.offsetMs ?? 0;
    const agora = () => Date.now() + offsetServidorMs();
    /** O computador acertou o relógio: as medidas antigas já não valem. Com a rede ainda em baixo, o relógio acabado de acertar serve até à medida seguinte. */
    const aoSaltar = async (tentativas = 3) => {
        vigiaDoSalto.aceitar();
        sincronizacoes.length = 0;
        for (let i = 1; !(await medirRelogio()).sincronizado && i < tentativas; i++) await dormir(2000);
        estadoAgendador.atualizar({ desvioRelogioMs: offsetServidorMs() });
    };
    /** R550: o `esperarAte` só vê os saltos das pausas dele; aqui veem-se os que aconteceram enquanto se fazia outra coisa (as verificações, a vigia, o `inscrever`). */
    const confirmarRelogio = async (tentativas = 3) => {
        if (!vigiaDoSalto.saltoMs()) return;
        log('O relógio do computador saltou: nova medição do relógio do servidor.');
        await aoSaltar(tentativas);
    };
    const esperar = async (/** @type {number} */ ms, { calado = false, aCadaVolta = /** @type {(() => void) | undefined} */ (undefined) } = {}) => {
        await confirmarRelogio();
        return esperarAte(new Date(ms), offsetServidorMs, { log: calado ? () => {} : (...partes) => log(partes.join(' ')), toleranciaSaltoMs: TOLERANCIA_MS, aoSaltar: () => aoSaltar(), aCadaVolta });
    };

    // C3 (decisão 10, R449): enquanto espera, de D-14 até 2 h antes de T-65, uma leitura por dia das páginas das UCs do ciclo
    // (só leitura, neste processo e nesta sessão); push só com o que é novo. `VIGIA_DIARIA=false` desliga-a.
    const correrVigia = async (/** @type {(ms: number) => Promise<unknown>} */ esperarPelaVigia) => {
        if (process.env.VIGIA_DIARIA !== 'false') {
            await esperarComVigiaDiaria({
                alvoMs, ateMs: alvoMs - 65 * MIN, agora,
                esperarAte: esperarPelaVigia,
                vigiar: () => vigiarComBrowser(config, { nomes: ciclo.ucs, env: { ...process.env, ...credenciaisDoDisco() }, log }),
                avisar, log
            });
        }
    };

    estadoAgendador.atualizar({ fase: 'arranque', horaH: alvo.toISOString(), ciclo: indice + 1, ciclos: total, cadeiras: ucsDoCiclo.map((/** @type {any} */ uc) => uc.nome), aquecimentoEm: new Date(alvoMs - minutosDeAquecimento(config) * MIN).toISOString() });
    if (indice > 0) {
        log(`Ciclo ${indice + 1}/${total}: a esperar até 65 minutos antes de ${alvo.toISOString()}.`);
        // R547: a vigia diária desta abertura corre nesta espera. Antes só se chamava depois dela, quando já não havia dias nenhuns pela frente.
        const fimDaFolga = alvoMs - 65 * MIN - MARGEM_MS;
        await correrVigia(async ms => { await passarOTempo(ms); return esperar(ms); });
        await passarOTempo(fimDaFolga);
        await esperar(alvoMs - 65 * MIN);
    }
    if (ciclo.ucs) log(`Ciclo ${indice + 1}/${total}: alvo de execução ${alvo.toISOString()}, UCs: ${ciclo.ucs.join(', ')}.`);
    else log(`Alvo de execução: ${alvo.toISOString()} (${config.diaExecucao} ${config.horaExecucao})`);

    const fimMs = fimDoCiclo({ alvoMs, janelaMs, agoraMs: Date.now(), proximoAlvoMs });
    estadoAgendador.atualizar({ fimEm: new Date(fimMs).toISOString() });
    if (Date.now() > alvoMs) {
        const estado = carregarEstado();
        if (ucsDoCiclo.every((/** @type {any} */ uc) => resultadoConcluido(estado, uc.nome))) {
            log('A hora H já passou e as UCs desta abertura já estão inscritas: não há nada a fazer.');
            return true;
        }
        if (fimMs <= Date.now()) { log('A hora H já passou e a abertura seguinte está a começar.'); return false; }
        log(`Arranque depois da hora H: a tentar já, até ${new Date(fimMs).toISOString()}.`);
    }

    const vigiaDaVersao = criarVigiaDaVersao({ versaoDoArranque, avisar, log, atualizarEstado: parcial => estadoAgendador.atualizar(parcial) });
    // A2 (D70): se faltar algo à partida (corrente, rede, relógio do servidor...), repete a verificação até T-60, com um único push. R545: depois disso segue.
    const arranque = await esperarCondicoesDeArranque({
        prazoMs: alvoMs - 60 * MIN,
        sincronizar: medirRelogio,
        inspecionar: opcoes => inspecionarHost(opcoes),
        avisar: faltas => avisar('sniper: falta uma condição', `Falta: ${faltas.join('; ')}. A verificação repete-se a cada minuto. À hora H o sniper tenta na mesma, mas resolve isto antes.`),
        avisarDesistencia: faltas => avisar('sniper: AMARELO, a espera continua', `Ainda falta: ${faltas.join('; ')}. O sniper continua a tentar e à hora H inscreve-te na mesma. Fica por perto; se for preciso, faz à mão, por esta ordem:\n${planoManual(ucsDoCiclo)}`),
        log
    });
    estadoAgendador.atualizar({ fase: 'espera', desvioRelogioMs: offsetServidorMs() });
    marcarProntidao('Rede e relógio', arranque.sincronizacao.sincronizado);
    marcarProntidao('Computador', arranque.host.ok);
    marcarVerificacoes(arranque.host.verificacoes);
    if (arranque.sincronizacao.sincronizado) log(`Relógio alinhado pelo cabeçalho Date do servidor (offset ${offsetServidorMs()} ms ± ${arranque.sincronizacao.incertezaMs ?? '?'} ms).`);
    else log(`AVISO: relógio do servidor indisponível (${arranque.sincronizacao.motivo}); fica o do computador, com nova medição a seguir.`);
    for (const v of arranque.host.verificacoes) log(`[${v.ok ? 'OK' : 'AVISO'}] Host — ${v.nome}: ${v.detalhe}`);
    if (arranque.host.verificacoes.some(v => v.nome === 'Sistema' && !v.ok)) {
        log('NO-GO: o agendador ainda não é suportado neste sistema; inscrição não iniciada.');
        return false;
    }

    const heartbeat = criarHeartbeat({ log });
    const comMonitor = Boolean(process.env.INFORESTUDANTE_HEARTBEAT_URL);
    let monitorAtivo = false;
    let cicloOk = false;
    let aInscrever = false;
    /** Liga o alarme de silêncio, se o dono o configurou. Devolve o que falhou. */
    const ligarMonitor = async () => {
        if (!comMonitor || monitorAtivo) return [];
        const inicio = await heartbeat.iniciar();
        monitorAtivo = inicio.ok;
        if (!inicio.ok) log(`AVISO: o alarme de silêncio não arrancou (${inicio.motivo}).`);
        return inicio.ok ? [] : ['o alarme de silêncio'];
    };

    try {
        await correrVigia(ms => esperar(ms));

        const warmupMinutos = minutosDeAquecimento(config);
        const instanteWarmup = alvoMs - warmupMinutos * MIN;
        log(`Aquecimento ${warmupMinutos > 0 ? `${warmupMinutos} minutos antes` : 'desativado'}.`);

        // ---------- as verificações ----------
        let hostAntes = '';
        /** O relógio e o computador: segundos, sem browser. @param {string} ponto @returns {Promise<string[]>} o que falhou */
        const verComputador = async ponto => {
            const redeAtual = await medirRelogio();
            const host = inspecionarHost({ redeOk: redeAtual.sincronizado });
            const texto = host.verificacoes.map(v => `[${v.ok ? 'OK' : 'AVISO'}] Host ${ponto} — ${v.nome}: ${v.detalhe}`);
            if (texto.join('\n') !== hostAntes) texto.forEach(linha => log(linha));
            hostAntes = texto.join('\n');
            marcarProntidao('Rede e relógio', redeAtual.sincronizado);
            marcarProntidao('Computador', host.ok);
            marcarVerificacoes(host.verificacoes);
            return host.verificacoes.filter(v => !v.ok).map(v => v.nome.toLowerCase());
        };

        /** @type {Map<string, boolean>} */
        const noBrowser = new Map();
        let ultimaVezNoBrowser = -Infinity;
        /** @type {string | null} */
        let loginRecusadoCom = null;
        const envDosFilhos = () => ({ ...process.env, ...credenciaisDoDisco(), ...(ciclo.ucs ? { INFORESTUDANTE_UCS: JSON.stringify(ciclo.ucs) } : {}), SESSAO_TOKEN: tokenDaSessao });
        const chaveDoLogin = (/** @type {Record<string, string | undefined>} */ env) => `${env.INFORESTUDANTE_USER}\n${env.INFORESTUDANTE_PASS}`;
        /** O que precisa do browser (a sessão, os horários e as páginas). @param {{ prazoMs: number, volta: number }} contexto */
        const verNoBrowser = async ({ prazoMs, volta }) => {
            const env = envDosFilhos();
            const credenciaisNovas = loginRecusadoCom !== null && loginRecusadoCom !== chaveDoLogin(env);
            const restaMs = prazoMs - agora();
            const falhadas = [...noBrowser].filter(([, ok]) => !ok).map(([nome]) => nome);
            const devo = volta === 1 || credenciaisNovas || (loginRecusadoCom === null && falhadas.length > 0 && agora() - ultimaVezNoBrowser >= TEMPOS.repetirNoBrowserMs);
            if (devo && restaMs < TEMPOS.minimoParaOBrowserMs) log('Sem tempo para verificar a sessão e as páginas antes do aquecimento; o próprio aquecimento entra na conta.');
            else if (devo) {
                const detalhe = await executarVerificacoesDetalhe({ log, linha: texto => log(`  ${texto}`), node: caminhoDoNode(), env, prazoMs: restaMs, aoComecar: nome => { estadoAgendador.atualizar({ aVerificar: [nome] }); }, aoAcabar: v => marcarProntidao(v.nome, v.ok), ...(volta === 1 || credenciaisNovas ? {} : { so: falhadas }) });
                estadoAgendador.atualizar({ aVerificar: [] });
                for (const v of detalhe.verificacoes) { noBrowser.set(v.nome, v.ok); marcarProntidao(v.nome, v.ok); }
                marcarVerificacoes(detalhe.verificacoes.map(({ nome, ok }) => ({ nome, ok })));
                loginRecusadoCom = detalhe.loginRecusado ? chaveDoLogin(env) : null;
                ultimaVezNoBrowser = agora();
            }
            if (noBrowser.size === 0) return ['sessão e páginas, que ficaram por verificar']; // não houve tempo: não se diz que está tudo bem
            return [...noBrowser].filter(([, ok]) => !ok).map(([nome]) => nome.toLowerCase());
        };

        let disseOModo = false;
        /** O aviso de um ponto: na 1.ª vez, quando recupera, e quando o site recusa a palavra-passe. */
        const contarPonto = async (/** @type {string} */ ponto, /** @type {{ ok: boolean, falhas: string[], loginRecusado: boolean }} */ r, { volta = 1, antes = /** @type {any} */ (null), atrasado = false } = {}) => {
            if (r.ok) pontosFeitos.add(ponto);
            estadoAgendador.atualizar({ pontos: PONTOS.map(([nome]) => ({ nome, feito: pontosFeitos.has(nome) })) });
            if (volta === 1 || r.ok || r.falhas.join() !== antes?.falhas.join()) log(`Ponto ${ponto}: ${r.ok ? 'tudo certo' : `falhou ${r.falhas.join(', ')}; a espera continua`}.`);
            if (volta > 1 && !r.ok && !(r.loginRecusado && !antes?.loginRecusado)) return;
            const chegou = await avisarPonto(ponto, r, { config, modo: disseOModo ? undefined : modo, ucs: ucsDoCiclo, recuperou: volta > 1 && r.ok, atrasado, notificar: (c, titulo, corpo) => enviarPush(c, titulo, corpo, texto => log(texto)) });
            disseOModo ||= chegou;
            if (config.notificacao?.ativa || comMonitor) marcarProntidao('Monitor e avisos', (!config.notificacao?.ativa || chegou) && (!comMonitor || monitorAtivo));
        };

        await executarPontosDeControlo({
            alvo: alvoMs, ateMs: instanteWarmup, agora,
            esperarAte: (instante, calado) => esperar(instante, { calado }),
            verificar: async (ponto, contexto) => {
                estadoAgendador.atualizar({ fase: 'pontos', pontoAtual: ponto });
                if (contexto.volta === 1) await vigiaDaVersao.verificar(ponto); // R475: só avisa; não muda o veredicto do ponto
                const falhas = [...await verComputador(ponto), ...await ligarMonitor(), ...await verNoBrowser(contexto)];
                return { ok: falhas.length === 0, falhas, loginRecusado: loginRecusadoCom !== null };
            },
            aoResultado: contarPonto
        });

        await esperar(instanteWarmup);
        await ligarMonitor();
        estadoAgendador.atualizar({ fase: 'inscrever' });

        // ---------- a inscrição ----------
        aInscrever = true;
        /** Os pontos que caem durante o aquecimento (o T-2) só veem o relógio e o computador, ao lado do `inscrever`, que já tem a sessão aberta. */
        const pontosNoAquecimento = async () => {
            for (const [nome, antes] of PONTOS) {
                if (alvoMs - antes < instanteWarmup || alvoMs - antes < agora()) continue;
                await esperar(alvoMs - antes, { calado: true, aCadaVolta: () => { if (!aInscrever) throw new Error('o inscrever já acabou'); } });
                estadoAgendador.atualizar({ pontoAtual: nome });
                const falhas = await verComputador(nome);
                await contarPonto(nome, { ok: falhas.length === 0, falhas, loginRecusado: false });
            }
        };
        pontosNoAquecimento().catch(() => { /* o `inscrever` acabou antes do ponto */ });

        let recusas = 0;
        for (let tentativa = 1, seguidas = 1; ; tentativa++, seguidas++) {
            await confirmarRelogio(1); // uma só medida: à hora H não se espera por um site lento
            const calibrada = melhorSincronizacao(sincronizacoes); // R526 (item 9)
            const incertezaMs = calibrada ? calibrada.incertezaMs : INCERTEZA_SEM_MEDIDA_MS;
            if (tentativa === 1) {
                log(warmupMinutos > 0 && agora() < alvoMs ? 'A iniciar o aquecimento do browser e da sessão...' : 'Hora atingida! A correr src/inscrever.js...');
                log(`Disparo calibrado: offset ${offsetServidorMs()} ms ± ${incertezaMs ?? '?'} ms (a melhor de ${sincronizacoes.length} medidas); as rondas começam ${janelaAntesMs(Number(incertezaMs)) / 1000} s antes de H.`);
            }
            const env = envDosFilhos();
            estadoAgendador.atualizar({ tentativa });
            const resultado = await correrInscrever({
                terminal,
                env: {
                    ...env,
                    ...envDoCiclo({ alvo, ucs: ciclo.ucs, offsetServidorMs: offsetServidorMs(), keepAliveSegundos: config.keepAliveSegundos, ...(Number.isFinite(incertezaMs) ? { incertezaMs } : {}) }),
                    TIMEOUT_ESPERA_MS: String(Math.max(MIN, fimMs - Math.max(agora(), alvoMs))),
                    INFORESTUDANTE_TENTATIVA: String(tentativa)
                },
                prazoMs: Math.max(2 * MIN, fimMs - agora() + 3 * MIN),
                aoMudar: pid => anotarFilhoDaSessao(tokenDaSessao, pid)
            });
            if (resultado.ok) {
                cicloOk = true;
                log('inscrever.js terminou normalmente.');
                return true;
            }
            if (resultado.codigo === CODIGO_FICARAM_POR_INSCREVER) { // R546: acabou, e o próprio `inscrever` já avisou o que faltou; o monitor é que não pode dizer que correu bem
                log('inscrever.js chegou ao fim, mas ficaram UCs por inscrever. Vê o «Resumo final» acima.');
                return true;
            }
            log(`inscrever.js parou a meio (tentativa ${tentativa}): ${resultado.erro}`);
            await confirmarRelogio(1); // senão um salto fazia desistir antes do fim da janela

            if (resultado.codigo === CODIGO_LOGIN_RECUSADO && ++recusas >= 2) {
                log('O site recusou o login duas vezes e as tentativas pararam, para não bloquear a conta. Recomeçam quando corrigires a palavra-passe.');
                await avisar('sniper: o site recusou a tua palavra-passe', `Corrige-a já no sniper, em Configurações: o sniper volta a tentar assim que mudar. Ou faz à mão agora, por esta ordem:\n${planoManual(ucsDoCiclo)}`);
                while (agora() < fimMs && chaveDoLogin(envDosFilhos()) === chaveDoLogin(env)) await dormir(2000);
                if (agora() >= fimMs) break;
                log('A palavra-passe mudou: nova tentativa.');
                recusas = 0;
                seguidas = 0;
                continue;
            }
            const pausa = resultado.codigo === CODIGO_LOGIN_RECUSADO ? 15_000 : pausaAntesDeRelancar({ faltaMs: alvoMs - agora(), seguidas });
            if (agora() + pausa >= fimMs) break;
            if (tentativa === 3) await avisar('sniper: a inscrição está com problemas', `Já falhou ${tentativa} vezes; o sniper continua a tentar até às ${new Date(fimMs).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' })}. Vai fazendo à mão, por esta ordem:\n${planoManual(ucsDoCiclo)}`);
            await dormir(pausa);
        }

        log('A janela acabou sem o inscrever terminar bem. Vê "agendador.log" e a pasta screenshots/.');
        await avisar('sniper: o bot parou — faz à mão já', `A janela acabou sem a inscrição feita. Entra no InforEstudante e inscreve-te à mão, por esta ordem:\n${planoManual(ucsDoCiclo)}`);
        return false;
    } finally {
        aInscrever = false;
        if (monitorAtivo) {
            const resultadoHeartbeat = await heartbeat.terminar(cicloOk);
            if (!resultadoHeartbeat.ok) log(`Heartbeat terminou com aviso: ${resultadoHeartbeat.motivo}.`);
        }
    }
}

module.exports = { correrCiclo, fimDoCiclo, pausaAntesDeRelancar, credenciaisDoDisco, minutosDeAquecimento, AQUECIMENTO_POR_OMISSAO_MIN };
