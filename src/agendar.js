/**
 * Agendador: lê "diaExecucao" + "horaExecucao" do config.json, espera até
 * esse instante e depois arranca src/inscrever.js, com reinício automático
 * se o processo rebentar por completo (não uma UC isolada, mas um crash
 * geral: browser fechado inesperadamente, falha de rede grave, etc.).
 * O que se faz em cada abertura está em `cicloAgendado.js` (R545).
 *
 * Uso no dia: correr isto bastante antes da hora prevista, e deixar o
 * portátil ligado, sem suspender (ver nota sobre "caffeinate" no plano).
 *
 *   node src/agendar.js
 */
const { performance } = require('node:perf_hooks');
const { lerConfig } = require('./config');
const { planearCiclos, executarCiclos } = require('./ciclos');
const { adquirirLock, tomarSessao, agendadorAtivo, anotarFilhoDaSessao } = require('./lock');
const { rodarLogSeGrande } = require('./rotacaoLog');
const { contar } = require('./plural');
const { anexarPrivado } = require('./escritaPrivada');
const { criarEstadoAgendador, lerMotivoDaParagem } = require('./estadoAgendador');
const { modoDeGravacao } = require('./modo');
const { enviarPush } = require('./notificacoes');
const { lerVersaoNoDisco } = require('./versaoNoDisco');
const { correrCiclo, credenciaisDoDisco } = require('./cicloAgendado');
const { saltoRelogioExcede } = require('./hostGuard');
const { criarAvisoDoInicio, porApanhar, cacarAte, cacaLigada, opcaoDepoisDaHoraH, opcaoNoDisco, DIAS_DEPOIS_DA_HORA_H } = require('./depoisDaHoraH');
const { carregarEstado } = require('./estado');

/** Uma abertura com mais tempo do que isto já passou: não se tenta. O arranque automático corre a cada entrada no Mac, e o config pode ser de outro semestre. */
const ATRASO_MAXIMO_MS = 24 * 60 * 60_000;
/** Entre dois avisos da mesma paragem: o launchd volta a arrancar o agendador de 10 em 10 segundos. */
const ENTRE_AVISOS_DE_PARAGEM_MS = 60 * 60_000;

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
        try { anexarPrivado(ficheiro, linha + '\n'); } catch (_) { /* R545: com o disco cheio perde-se a linha, não a inscrição */ }
    };
}

/** R473 (decisão 3 da R471): com a hora H a mais de uma hora, a linha «Faltam» escreve-se só a cada `INTERVALO_DA_CONTAGEM_LONGE_MS` (a verificação continua de 30 em 30 s). */
const INTERVALO_DA_CONTAGEM_LONGE_MS = 30 * 60_000;
const CONTAGEM_LONGE_A_PARTIR_DE_MS = 60 * 60_000;

/** O que falta, para o registo: em minutos, ou em dias e horas quando é mais de um dia (R594, D533). @param {number} ms */
function faltamPorExtenso(ms) {
    const minutos = Math.floor(ms / 60_000), dias = Math.floor(minutos / 1440);
    if (!dias) return `Faltam ${(ms / 60_000).toFixed(1)} minutos. A verificar de novo em 30s...`;
    return `${dias === 1 ? 'Falta' : 'Faltam'} ${contar(dias, 'dia')} e ${Math.floor(minutos % 1440 / 60)}:${String(minutos % 60).padStart(2, '0')} h. A verificar de novo em 30s...`;
}

/**
 * R545 (D470): o relógio do computador salta quando o sistema o acerta. Com `aoSaltar` a espera mede outra vez o servidor e continua; sem ele, lança.
 * @param {Date} alvo
 * @param {number | (() => number)} [offsetServidorMs] uma função lê-se a cada volta: o acerto do relógio pode mudar a meio da espera
 * @param {{ agora?: () => number, monotono?: () => number, toleranciaSaltoMs?: number, log?: (...args: unknown[]) => void, dormir?: (ms: number) => Promise<unknown>,
 *   aoSaltar?: () => Promise<unknown>, aCadaVolta?: () => unknown }} [opcoes] `aCadaVolta`: corre antes de cada pausa; se lançar, a espera acaba com esse erro
 */
async function esperarAte(alvo, offsetServidorMs = 0, { agora = Date.now, monotono = () => performance.now(), toleranciaSaltoMs = 5000, log = (/** @type {unknown[]} */ ..._args) => {}, dormir = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms)), aoSaltar, aCadaVolta } = {}) {
    const offset = () => (typeof offsetServidorMs === 'function' ? offsetServidorMs() : offsetServidorMs);
    let ultimaLinhaMono = -Infinity;
    while (true) {
        aCadaVolta?.();
        const paredeInicio = agora();
        const monotonoInicio = monotono();
        const faltamMs = alvo.getTime() - (paredeInicio + offset());

        if (faltamMs <= 0) return;

        if (faltamMs > 60_000) {
            const longe = faltamMs > CONTAGEM_LONGE_A_PARTIR_DE_MS;
            if (!longe || monotonoInicio - ultimaLinhaMono >= INTERVALO_DA_CONTAGEM_LONGE_MS) {
                log(`${faltamPorExtenso(faltamMs)}`);
                ultimaLinhaMono = monotonoInicio;
            }
            await dormir(30_000);
        } else {
            log(`Faltam ${(faltamMs / 1000).toFixed(1)} segundos...`);
            await dormir(Math.min(1000, faltamMs));
        }
        if (saltoRelogioExcede(paredeInicio, agora(), monotonoInicio, monotono(), toleranciaSaltoMs)) {
            if (!aoSaltar) throw new Error('Salto do relógio detetado durante a espera; agendador interrompido por segurança.');
            log('O relógio do computador saltou: nova medição do relógio do servidor.');
            await aoSaltar();
        }
    }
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
        erro(`Não foi possível libertar a sessão da conta: ${/** @type {Error} */ (err).message}`);
    }
    try {
        libertarLock();
        log('Lock do agendador libertado.');
    } catch (err) {
        erro(`Não foi possível libertar o lock ${process.env.AGENDADOR_LOCK_PATH || './agendador.lock'}: ${/** @type {Error} */ (err).message}`);
    }
}

/**
 * @param {{ saida?: (linha: string) => void, erro?: (texto: string) => void, terminal?: { log: (texto: string) => void, error: (texto: string) => void } }} [opcoes]
 *   `saida`/`erro`/`terminal`: para onde vai o que o agendador diz (a camada fina passa o console).
 */
async function main({ saida = () => {}, erro = () => {}, terminal } = {}) {
    const log = criarLog({ saida });
    // A leitura e a validação acontecem antes do cálculo e antes de esperar.
    let config = carregarConfig();
    const alvo = calcularAlvo(config);
    let ciclos = planearCiclos(config); // I5a-2b (D207): um ciclo por abertura; sem datas por UC é um só, com todas as UCs
    const libertarLock = adquirirLock();
    // C5.1a (N1): a sessão da conta; o filho `inscrever` passa com o token (SESSAO_TOKEN), qualquer outro processo é recusado.
    let libertarSessao;
    try { libertarSessao = tomarSessao('agendar'); } catch (err) { libertarLock(); throw err; }
    // C4.1: com o lock na mão (uma 2.ª instância não chega aqui) e antes da 1.ª linha do registo.
    rodarLogSeGrande('agendador.log');
    let sucesso = false;
    // R151 (D134): canal de saída para a CLI; nunca lança e nunca muda o fluxo (ver src/estadoAgendador.js).
    const estadoAgendador = criarEstadoAgendador();
    const simulado = modoDeGravacao(process.env.DRY_RUN).simular;
    // R475 (D399): a versão com que arrancou; em cada ponto de controlo compara-se com a do disco (ver src/versaoNoDisco.js).
    const versaoDoArranque = lerVersaoNoDisco();
    estadoAgendador.atualizar({ fase: 'arranque', modo: simulado ? 'simulacao' : 'gravacao', horaH: alvo.toISOString(), iniciadoEm: new Date().toISOString(), versaoApp: versaoDoArranque });

    const avisoDoInicio = criarAvisoDoInicio();
    /**
     * R547 (D474): procura vaga, até `ateMs`, nas UCs cuja hora H já passou e que ficaram por inscrever. Nunca lança: a inscrição seguinte não pode depender disto.
     * R549: as aberturas até `feitasAteMs` já foram feitas, mesmo que o relógio do computador ainda não tenha lá chegado: a hora H é a do site.
     * @param {number} ateMs @param {boolean} entreAberturas @param {number} feitasAteMs
     */
    const procurarVaga = async (ateMs, entreAberturas, feitasAteMs) => {
        try {
            const opcaoAgora = () => opcaoNoDisco(opcaoDepoisDaHoraH(config)); // R549 (D478): pode ter mudado na CLI depois de o agendador arrancar
            if (!cacaLigada({ depoisDaHoraH: opcaoAgora() }, process.env)) return 'nada';
            const abertas = planearCiclos(config).filter(c => c.alvo.getTime() <= Math.max(Date.now(), feitasAteMs));
            const nomes = abertas.flatMap(c => c.ucs ?? config.unidadesCurriculares.map((/** @type {any} */ uc) => uc.nome));
            const faltam = porApanhar(nomes, carregarEstado());
            if (!faltam.length || ateMs <= Date.now()) return 'nada';
            estadoAgendador.atualizar({ fase: 'caca' });
            return await cacarAte({
                config, opcaoAgora, nomes: faltam, ateMs, jaAbriuMs: feitasAteMs, entreAberturas, avisarInicio: avisoDoInicio(faltam, entreAberturas), faltamAgora: () => porApanhar(faltam, carregarEstado()), log: texto => log(texto), terminal,
                env: { ...process.env, ...credenciaisDoDisco(), SESSAO_TOKEN: libertarSessao.token },
                avisar: (titulo, corpo) => enviarPush(config, titulo, corpo, texto => log(texto)).catch(() => false),
                aoMudar: pid => anotarFilhoDaSessao(libertarSessao.token, pid)
            });
        } catch (err) {
            log(`A caça às vagas não correu (${/** @type {Error} */ (err).message}).`);
            return 'nada';
        }
    };
    /** Entre duas aberturas, a espera pela seguinte aproveita-se para procurar o que ficou da anterior. @param {number} ateMs @param {number} feitasAteMs */
    const passarOTempo = async (ateMs, feitasAteMs) => { if (await procurarVaga(ateMs, true, feitasAteMs) !== 'nada') estadoAgendador.atualizar({ fase: 'espera' }); };

    /**
     * Um ciclo por abertura (I5a-2b, D207). R545: um erro que ninguém esperava não acaba com a inscrição: diz-se, e o ciclo recomeça onde estiver a hora,
     * até ao fim da janela.
     * @param {import('./ciclos').Ciclo} ciclo @param {number} indice @param {number} total
     */
    const correrComRecuperacao = async (ciclo, indice, total) => {
        const fimMs = ciclo.alvo.getTime() + Number(config.timeoutEsperaMinutos || 20) * 60_000;
        for (let falhas = 1; ; falhas++) {
            try {
                return await correrCiclo({ config, ciclo, indice, total, proximoAlvoMs: ciclos[indice + 1]?.alvo.getTime() ?? null, log: texto => log(texto), terminal, estadoAgendador, tokenDaSessao: libertarSessao.token, versaoDoArranque, esperarAte, passarOTempo: ateMs => passarOTempo(ateMs, ciclos[indice - 1]?.alvo.getTime() ?? 0) });
            } catch (err) {
                const motivo = /** @type {Error} */ (err).message;
                log(`O ciclo parou com um erro inesperado (${motivo}).`);
                if (Date.now() >= fimMs) throw err;
                if (falhas === 1) await enviarPush(config, 'sniper: recomeçou depois de um erro', `${motivo}. O sniper volta a tentar sozinho; confirma nele que está tudo bem.`, texto => log(texto)).catch(() => false);
                await new Promise(r => setTimeout(r, Math.min(60_000, 5000 * falhas)));
            }
        }
    };

    try {
        log(`Lock do agendador adquirido. PID ${process.pid}.`);
        log(`Versão ${versaoDoArranque ?? 'desconhecida'}.`);
        for (;;) {
            const resultado = await executarCiclos({ ciclos, executar: correrComRecuperacao, janelaMs: ATRASO_MAXIMO_MS, log });
            sucesso = resultado.ok;
            const ultimaMs = Math.max(...planearCiclos(config).map(c => c.alvo.getTime()));
            if (await procurarVaga(ultimaMs + DIAS_DEPOIS_DA_HORA_H * 24 * 60 * 60_000, false, ultimaMs) !== 'abertura') break;
            // R547: o dono marcou outra abertura enquanto se procurava vaga: passa-se a ela sem ninguém ter de voltar a ligar o agendador.
            config = carregarConfig();
            ciclos = planearCiclos(config).filter(c => c.alvo.getTime() > Math.max(Date.now(), ultimaMs));
            if (!ciclos.length) break;
            log(`Há uma abertura nova no config: ${ciclos[0].alvo.toISOString()}. A espera passa para ela.`);
        }
    } finally {
        estadoAgendador.atualizar({ fase: sucesso ? 'terminado' : 'parado' });
        libertarSessaoELock({ libertarSessao, libertarLock, log, erro });
    }
}

/**
 * R545: o agendador não conseguiu arrancar (por exemplo, outra parte do sniper está ligada à conta). Avisa no telemóvel, no máximo uma vez por hora pela mesma
 * razão, porque o arranque automático insiste de 10 em 10 segundos. Com outro agendador vivo não há nada a dizer: é esse que manda. Nunca lança.
 * @param {Error} err
 * @param {{ avisar?: typeof enviarPush, agora?: () => number }} [opcoes]
 */
async function avisarParagem(err, { avisar = enviarPush, agora = Date.now } = {}) {
    try {
        if (agendadorAtivo().ativo) return false;
        const anterior = lerMotivoDaParagem();
        if (anterior?.motivo === err.message.slice(0, 200) && agora() - anterior.emMs < ENTRE_AVISOS_DE_PARAGEM_MS) return false;
        const config = lerConfig();
        if (planearCiclos(config).every(c => agora() > c.alvo.getTime() + ATRASO_MAXIMO_MS)) return false;
        criarEstadoAgendador().atualizar({ fase: 'parado', horaH: calcularAlvo(config).toISOString(), modo: modoDeGravacao(process.env.DRY_RUN).simular ? 'simulacao' : 'gravacao', motivo: err.message });
        await avisar(config, 'sniper: o agendador não está a correr', `${err.message}. Abre o sniper e resolve antes da hora H.`, () => {});
        return true;
    } catch (_) { return false; }
}

if (require.main === module) {
    try { require('dotenv').config(); } catch (_) { /* variáveis podem vir do ambiente */ }
    main({ saida: linha => console.log(linha), erro: texto => console.error(texto), terminal: console }).catch(async err => {
        console.error('Erro fatal no agendador:', err);
        await avisarParagem(err);
        process.exit(1);
    });
}

module.exports = { faltamPorExtenso, ATRASO_MAXIMO_MS, INTERVALO_DA_CONTAGEM_LONGE_MS, esperarAte, carregarConfig, calcularAlvo, criarLog, libertarSessaoELock, avisarParagem, main };
