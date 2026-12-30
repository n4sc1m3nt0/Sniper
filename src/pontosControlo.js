'use strict';
const { performance } = require('node:perf_hooks');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const { opcoesDeLancamento } = require('./processos');
const { lerConfig } = require('./config');
const { enviarPush } = require('./notificacoes');
const { planoManual } = require('./alertaDoSite');
const { CODIGO_LOGIN_RECUSADO } = require('./login');

/** D172 (R153): T-60, T-10 e T-2 são minutos antes da hora H (o dono confirmou); a antecedência está em milissegundos.
 * @type {Array<[string, number]>} */
const PONTOS = [['T-60', 60 * 60_000], ['T-10', 10 * 60_000], ['T-2', 2 * 60_000]];

/**
 * R545 (D470): os tempos dos pontos. `folgaMs`: as verificações acabam sempre esta folga antes do que vem a seguir (o ponto seguinte ou o
 * aquecimento). `minimoParaOBrowserMs`: com menos do que isto não se abre o browser para verificar, só se vê o relógio e o computador.
 */
const TEMPOS = { folgaMs: 15_000, minimoParaOBrowserMs: 45_000, repetirMs: 60_000, repetirNoBrowserMs: 5 * 60_000 };

/**
 * R545 (D470): os pontos de controlo avisam e repetem, não vetam. Antes, uma falha de segundos num dos três instantes, ou arrancar a menos de uma
 * hora de H, cancelava a inscrição: perdia-se a vaga de certeza para evitar um risco que o `inscrever` já trata (na dúvida não grava).
 * Agora: um ponto que falha repete-se até ao ponto seguinte; um ponto que já passou à partida faz-se logo, atrasado; e no fim segue-se sempre.
 * @template {{ ok: boolean }} R
 * @param {{
 *   alvo: number, ateMs: number, agora: () => number,
 *   esperarAte: (instante: number, calado?: boolean) => Promise<unknown>,
 *   verificar: (ponto: string, contexto: { prazoMs: number, volta: number, atrasado: boolean }) => Promise<R>,
 *   aoResultado?: (ponto: string, resultado: R, contexto: { volta: number, antes: R | null, atrasado: boolean }) => Promise<unknown>
 * }} opcoes `ateMs`: quando começa o aquecimento; os pontos daí em diante são de quem o corre
 * @returns {Promise<{ ok: boolean, resultados: { ponto: string, ok: boolean }[] }>}
 */
async function executarPontosDeControlo({ alvo, ateMs, agora, esperarAte, verificar, aoResultado = async () => {} }) {
    const todos = PONTOS.map(([nome, antes]) => ({ nome, ms: alvo - antes, atrasado: false })).filter(p => p.ms < ateMs);
    const passados = todos.filter(p => p.ms < agora());
    const pontos = todos.filter(p => p.ms >= agora());
    if (passados.length && agora() < ateMs) pontos.unshift({ nome: passados[passados.length - 1].nome, ms: agora(), atrasado: true });
    const resultados = [];
    for (const [i, { nome, ms, atrasado }] of pontos.entries()) {
        const prazoMs = Math.min(pontos[i + 1]?.ms ?? ateMs, ateMs) - TEMPOS.folgaMs;
        if (!atrasado) await esperarAte(ms);
        /** @type {R | null} */
        let antes = null;
        for (let volta = 1; ; volta++) {
            const r = await verificar(nome, { prazoMs, volta, atrasado });
            await aoResultado(nome, r, { volta, antes, atrasado });
            antes = r;
            if (r.ok || agora() + TEMPOS.repetirMs >= prazoMs) break;
            await esperarAte(agora() + TEMPOS.repetirMs, true);
        }
        resultados.push({ ponto: nome, ok: antes.ok });
    }
    return { ok: resultados.every(r => r.ok), resultados };
}

/**
 * Corre um comando e espera por ele, no máximo `prazoMs` (R545: um browser preso numa verificação deixava o agendador à espera para sempre).
 * Passado o prazo pede-lhe que saia (o Playwright fecha o browser com o SIGTERM) e, 5 s depois, mata-o.
 * @param {string} comando
 * @param {string[]} argumentos
 * @param {{ spawnFn?: typeof spawn, plataforma?: NodeJS.Platform, env?: Record<string, string | undefined>, prazoMs?: number, linha?: ((texto: string) => void) | null }} [opcoes]
 *   `linha`: recebe o que o comando escreve; sem ela vai para o terminal
 * @returns {Promise<{ status: number | null, error: Error | null }>}
 */
function correrComando(comando, argumentos, { spawnFn = spawn, plataforma = process.platform, env, prazoMs, linha = null } = {}) {
    return new Promise(resolve => {
        /** @type {Error | null} */
        let erro = null;
        const filho = spawnFn(comando, argumentos, { stdio: linha ? ['ignore', 'pipe', 'pipe'] : 'inherit', ...(env ? { env: /** @type {NodeJS.ProcessEnv} */ (env) } : {}), ...opcoesDeLancamento(comando, plataforma) });
        if (linha) for (const fluxo of [filho.stdout, filho.stderr]) if (fluxo) createInterface({ input: fluxo }).on('line', linha);
        /** @type {ReturnType<typeof setTimeout>[]} */
        const relogios = [];
        if (Number.isFinite(prazoMs)) {
            relogios.push(setTimeout(() => {
                erro = new Error(`tempo esgotado ao fim de ${Math.round(Number(prazoMs) / 1000)} s`);
                filho.kill('SIGTERM');
                relogios.push(setTimeout(() => filho.kill('SIGKILL'), 5000));
            }, Math.max(0, Number(prazoMs))));
        }
        filho.on('error', e => { erro = e; });
        filho.on('close', codigo => { relogios.forEach(clearTimeout); resolve({ status: codigo, error: erro }); });
    });
}

/** As verificações com browser: o nome no ecrã, o nome no registo e o ficheiro. Correm com este mesmo Node, sem o `npm`, que o launchd não encontra (R545).
 * @type {Array<[string, string, string[]]>} */
const VERIFICACOES = [
    ['Sessão', 'login, UCs e turmas', ['src/preflight.js', '--login']],
    ['Horários', 'verificar horários', ['src/verificar.js']],
    ['Página', 'o bot entende as páginas', ['src/contrato-cli.js']]
];

/**
 * R154 (D135): corre as verificações (Sessão, Horários, Página) todas, sem parar à primeira falha, e guarda o resultado de cada uma, para o ecrã
 * poder dizer quais falharam. R545: a exceção é o login recusado: as outras duas só repetiam a mesma palavra-passe errada.
 * @param {{ correr?: (comando: string, args: string[], opcoes: { env?: Record<string, string | undefined>, prazoMs?: number, linha?: ((texto: string) => void) | null }) => Promise<{ status: number | null, error?: Error | null }>,
 *   log?: (texto: string) => void, node?: string, env?: Record<string, string | undefined>, prazoMs?: number, agora?: () => number, linha?: ((texto: string) => void) | null, so?: string[], aoComecar?: (nome: string) => void, aoAcabar?: (v: { nome: string, ok: boolean }) => void }} [opcoes]
 *   `aoComecar`, `aoAcabar` (R583): para o ecrã mostrar qual está a correr; se rebentarem, a verificação segue
 *   `so`: só estas verificações (as que faltam); `prazoMs`: o tempo para todas juntas
 * @returns {Promise<{ ok: boolean, verificacoes: Array<{ nome: string, ok: boolean }>, loginRecusado: boolean }>}
 */
async function executarVerificacoesDetalhe({ correr = correrComando, log = console.log, node = process.execPath, env, prazoMs, agora = () => performance.now(), linha = null, so, aoComecar = () => {}, aoAcabar = () => {} } = {}) {
    const fim = Number.isFinite(prazoMs) ? agora() + Number(prazoMs) : null;
    const verificacoes = [];
    let loginRecusado = false;
    for (const [rotulo, nome, args] of VERIFICACOES) {
        if (so && !so.includes(rotulo)) continue;
        if (loginRecusado) { log(`FALHA: ${nome} (não correu: o login foi recusado)`); verificacoes.push({ nome: rotulo, ok: false }); continue; }
        let resultado;
        try { aoComecar(rotulo); } catch (_) { /* só informa */ }
        try { resultado = await correr(node, args, { env, linha, ...(fim === null ? {} : { prazoMs: Math.max(0, fim - agora()) }) }); }
        catch (error) { resultado = { status: null, error: /** @type {Error} */ (error) }; }
        const ok = !resultado.error && resultado.status === 0;
        if (rotulo === 'Sessão' && resultado.status === CODIGO_LOGIN_RECUSADO) loginRecusado = true;
        if (ok) log(`OK: ${nome}`);
        else log(`FALHA: ${nome}${resultado.error ? ` (${resultado.error.message})` : loginRecusado ? ' (o site recusou o login)' : ` (código ${resultado.status})`}`);
        verificacoes.push({ nome: rotulo, ok });
        try { aoAcabar({ nome: rotulo, ok }); } catch (_) { /* só informa */ }
    }
    return { ok: verificacoes.every(v => v.ok), verificacoes, loginRecusado };
}

async function executarVerificacoes(opcoes = {}) {
    return (await executarVerificacoesDetalhe(opcoes)).ok;
}

/**
 * O aviso de um ponto. VERDE: tudo certo. AMARELO: algo falhou, repete-se, e à hora H tenta-se na mesma. VERMELHO: o site recusou a palavra-passe,
 * que só o dono pode corrigir. D33: o primeiro aviso da corrida (`modo`) começa por «SIMULAÇÃO» ou «GRAVAÇÃO REAL».
 * R545 (D470): um aviso que não chega já não muda nada; antes, com o ntfy em baixo ou desligado, a inscrição ficava bloqueada.
 * @param {string} ponto
 * @param {{ ok: boolean, falhas: string[], loginRecusado?: boolean }} resultado
 * @param {{ config?: any, notificar?: (config: any, titulo: string, corpo: string) => Promise<unknown>, modo?: { simular: boolean }, ucs?: any[], recuperou?: boolean, atrasado?: boolean }} [opcoes]
 * @returns {Promise<boolean>} se o aviso chegou a algum canal
 */
async function avisarPonto(ponto, resultado, { config = lerConfig(), notificar = enviarPush, modo, ucs = [], recuperou = false, atrasado = false } = {}) {
    const cor = resultado.ok ? 'VERDE' : resultado.loginRecusado ? 'VERMELHO' : 'AMARELO';
    const prefixoModo = modo ? `${modo.simular ? 'SIMULAÇÃO' : 'GRAVAÇÃO REAL'} · ` : '';
    const plano = ucs.length ? `\n${planoManual(ucs)}` : '';
    let corpo = recuperou ? 'O que falhava já está bem.' : atrasado ? 'O agendador arrancou tarde e a verificação correu logo: está tudo bem.' : 'Está tudo bem.';
    if (resultado.loginRecusado) corpo = `O InforEstudante recusou a tua palavra-passe. Corrige-a no sniper, em Configurações, antes da hora H: o sniper volta a lê-la. Se não conseguires, faz à mão à hora H${plano ? `, por esta ordem:${plano}` : '.'}`;
    else if (!resultado.ok) corpo = `Falhou: ${resultado.falhas.join(', ')}. O sniper continua a tentar e à hora H inscreve-te na mesma. Fica por perto; se for preciso, faz à mão${plano ? `, por esta ordem:${plano}` : '.'}`;
    else if (plano && ponto === 'T-2') corpo += `\nSe o bot falhar à hora H, faz à mão, por esta ordem:${plano}`; // Beta C4 (decisão 11)
    try { return Boolean(await notificar(config, `${prefixoModo}sniper ${ponto}: ${cor}`, corpo)); } catch (_) { return false; }
}

module.exports = { executarPontosDeControlo, executarVerificacoes, executarVerificacoesDetalhe, correrComando, avisarPonto, PONTOS, TEMPOS, VERIFICACOES };
