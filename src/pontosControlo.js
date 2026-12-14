const { spawn } = require('node:child_process');
const { opcoesDeLancamento } = require('./processos');
const { lerConfig } = require('./config');
const { enviarPush } = require('./notificacoes');
const { planoManual } = require('./alertaDoSite');

/** D172 (R153): T-60, T-10 e T-2 são minutos antes da hora H (o dono confirmou); a antecedência está em milissegundos.
 * @type {Array<[string, number]>} */
const PONTOS = [['T-60', 60 * 60_000], ['T-10', 10 * 60_000], ['T-2', 2 * 60_000]];

/**
 * @param {{
 *   alvo: number,
 *   offsetServidorMs?: number,
 *   agora?: () => number,
 *   esperarAte: (instante: number, offsetServidorMs: number) => Promise<unknown>,
 *   verificar: (ponto: string) => Promise<boolean> | boolean,
 *   notificar: (ponto: string, ok: boolean) => Promise<boolean> | boolean,
 *   antesDoPonto?: (ponto: string) => Promise<boolean> | boolean
 * }} opcoes
 * @returns {Promise<{ ok: boolean, ponto?: string, motivo?: string }>}
 */
async function executarPontosDeControlo({ alvo, offsetServidorMs = 0, agora = Date.now,
    esperarAte, verificar, notificar, antesDoPonto = async (/** @type {string} */ _ponto) => true }) {
    for (const [ponto, antecedencia] of PONTOS) {
        const instante = alvo - antecedencia;
        if (agora() + offsetServidorMs > instante) return { ok: false, ponto, motivo: 'ponto de controlo ultrapassado' };
        await esperarAte(instante, offsetServidorMs);
        try {
            if (!(await antesDoPonto(ponto))) return { ok: false, ponto, motivo: 'preparação do ponto falhou' };
        } catch (_) { return { ok: false, ponto, motivo: 'preparação do ponto falhou' }; }
        let ok = false;
        try { ok = await verificar(ponto); } catch (_) { ok = false; }
        let push = false;
        try { push = await notificar(ponto, ok); } catch (_) { push = false; }
        if (!ok || !push) return { ok: false, ponto, motivo: !ok ? 'verificações falharam' : 'push falhou' };
        if (ponto === 'T-2' && agora() + offsetServidorMs >= alvo) {
            return { ok: false, ponto, motivo: 'controlo terminou depois da hora-alvo' };
        }
    }
    return { ok: true };
}

/**
 * @param {string} comando
 * @param {string[]} argumentos
 * @param {typeof spawn} [spawnFn]
 * @param {NodeJS.Platform} [plataforma]
 * @returns {Promise<{ status: number | null, error: Error | null }>}
 */
function correrComando(comando, argumentos, spawnFn = spawn, plataforma = process.platform) {
    return new Promise(resolve => {
        /** @type {Error | null} */
        let erroArranque = null;
        const filho = spawnFn(comando, argumentos, { stdio: 'inherit', ...opcoesDeLancamento(comando, plataforma) });
        filho.on('error', erro => { erroArranque = erro; });
        filho.on('close', codigo => resolve({ status: codigo, error: erroArranque }));
    });
}

/**
 * R154 (D135): corre as três verificações (Sessão, Horários, Página) todas, sem parar à primeira falha, e guarda o
 * resultado de cada uma, para o ecrã poder dizer quais falharam. O conjunto só é ok se as três forem.
 * @param {{ correr?: Function, log?: Function }} [opcoes]
 * @returns {Promise<{ ok: boolean, verificacoes: Array<{ nome: string, ok: boolean }> }>}
 */
async function executarVerificacoesDetalhe({ correr = correrComando, log = console.log } = {}) {
    /** @type {Array<[string, string, string[]]>} */
    const comandos = [
        ['Sessão', 'preflight --login', ['run', 'preflight', '--', '--login']],
        ['Horários', 'verificar horários', ['run', 'verificar']],
        ['Página', 'deriva das páginas', ['run', 'deriva']]
    ];
    const verificacoes = [];
    for (const [rotulo, nome, args] of comandos) {
        let resultado;
        try { resultado = await correr('npm', args); }
        catch (error) { resultado = { status: null, error }; }
        const ok = !resultado.error && resultado.status === 0;
        if (ok) log(`OK: ${nome}`);
        else log(`FALHA: ${nome}${resultado.error ? ` (${resultado.error.message})` : ` (código ${resultado.status})`}`);
        verificacoes.push({ nome: rotulo, ok });
    }
    return { ok: verificacoes.every(v => v.ok), verificacoes };
}

async function executarVerificacoes(opcoes = {}) {
    return (await executarVerificacoesDetalhe(opcoes)).ok;
}

/**
 * D33: o push de T-60 começa pelo modo («SIMULAÇÃO» ou «GRAVAÇÃO REAL»), para o dono o ver no
 * telemóvel um minuto antes de abrir. T-10 e T-2 não mudam; sem `modo` também não muda nada.
 * @param {string} ponto
 * @param {{ config?: any, verificar?: () => any, notificar?: Function, modo?: { simular: boolean }, ucs?: any[] }} [opcoes]
 */
async function verificarComPush(ponto, { config = lerConfig(), verificar = executarVerificacoes, notificar = enviarPush, modo, ucs = [] } = {}) {
    let ok = false;
    try { ok = await verificar(); } catch (_) { ok = false; }
    const prefixoModo = ponto === 'T-60' && modo ? `${modo.simular ? 'SIMULAÇÃO' : 'GRAVAÇÃO REAL'} · ` : '';
    let corpo = ok ? 'Verificações concluídas; autorização provisória.' : 'Verificações falharam; inscrição bloqueada.';
    // Beta C4 (decisão 11): o último push antes da hora (T-2) e qualquer ponto vermelho dizem o que fazer à mão.
    if (ucs.length && (!ok || ponto === 'T-2')) {
        corpo += ok ? `\nSe o bot falhar à hora H, faz à mão, por esta ordem:\n${planoManual(ucs)}` : `\nFaz à mão à hora H, por esta ordem:\n${planoManual(ucs)}`;
    }
    const push = await notificar(config, `${prefixoModo}Sniper ${ponto}: ${ok ? 'VERDE' : 'VERMELHO'}`, corpo);
    return ok && push;
}

module.exports = { executarPontosDeControlo, executarVerificacoes, executarVerificacoesDetalhe, correrComando, verificarComPush, PONTOS };
