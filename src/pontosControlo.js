const { spawnSync } = require('node:child_process');
const { lerConfig } = require('./config');
const { enviarPush } = require('./notificacoes');

const PONTOS = [['T-60', 60_000], ['T-10', 10_000], ['T-2', 2_000]];

async function executarPontosDeControlo({ alvo, offsetServidorMs = 0, agora = Date.now,
    esperarAte, verificar, notificar }) {
    for (const [ponto, antecedencia] of PONTOS) {
        const instante = alvo - antecedencia;
        if (agora() + offsetServidorMs > instante) return { ok: false, ponto, motivo: 'ponto de controlo ultrapassado' };
        await esperarAte(instante, offsetServidorMs);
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

function executarVerificacoes({ spawnFn = spawnSync, log = console.log } = {}) {
    const comandos = [
        ['preflight --login', ['run', 'preflight', '--', '--login']],
        ['verificar horários', ['run', 'verificar']],
        ['deriva das páginas', ['run', 'deriva']]
    ];
    for (const [nome, args] of comandos) {
        const resultado = spawnFn('npm', args, { encoding: 'utf8', stdio: 'inherit' });
        if (resultado.error || resultado.status !== 0) {
            log(`FALHA: ${nome}${resultado.error ? ` (${resultado.error.message})` : ` (código ${resultado.status})`}`);
            return false;
        }
        log(`OK: ${nome}`);
    }
    return true;
}

async function verificarComPush(ponto, { config = lerConfig('./config.json'), verificar = executarVerificacoes, notificar = enviarPush } = {}) {
    let ok = false;
    try { ok = verificar(); } catch (_) { ok = false; }
    const push = await notificar(config, `InforEstudante ${ponto}: ${ok ? 'VERDE' : 'VERMELHO'}`,
        ok ? 'Verificações concluídas; autorização provisória.' : 'Verificações falharam; inscrição bloqueada.');
    return ok && push;
}

module.exports = { executarPontosDeControlo, executarVerificacoes, verificarComPush, PONTOS };
