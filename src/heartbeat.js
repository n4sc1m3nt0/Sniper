/**
 * @param {string | undefined} valor
 * @returns {valor is string}
 */
function urlHttps(valor) {
    try { return new URL(/** @type {string} */ (valor)).protocol === 'https:'; } catch (_) { return false; }
}

function criarHeartbeat({ pingUrl = process.env.INFORESTUDANTE_HEARTBEAT_URL,
    pauseUrl = process.env.INFORESTUDANTE_HEARTBEAT_PAUSE_URL,
    apiKey = process.env.INFORESTUDANTE_HEARTBEAT_API_KEY,
    intervaloMs = Number(process.env.INFORESTUDANTE_HEARTBEAT_INTERVALO_MS) || 60_000,
    fetchImpl = globalThis.fetch, agendarIntervalo = setInterval, cancelarIntervalo = clearInterval,
    log = (/** @type {string} */ _mensagem) => {}, timeoutMs = 5000 } = {}) {
    /** @type {ReturnType<typeof setInterval> | null} */
    let timer = null;
    let iniciado = false;
    /** @type {Promise<boolean> | null} */
    let inFlight = null;

    /** @param {string} url */
    async function enviar(url) {
        if (inFlight) return false;
        const tarefa = (async () => {
            const controlador = new AbortController();
            const limite = setTimeout(() => controlador.abort(), timeoutMs);
            try {
                const resposta = await fetchImpl(url, { method: 'GET', signal: controlador.signal });
                if (!resposta.ok) log(`Heartbeat falhou (HTTP ${resposta.status}).`);
                return resposta.ok;
            } catch (_) {
                log(`Heartbeat falhou${controlador.signal.aborted ? ' por timeout' : ' por erro de rede'}.`);
                return false;
            } finally { clearTimeout(limite); }
        })();
        inFlight = tarefa;
        try { return await tarefa; }
        finally { if (inFlight === tarefa) inFlight = null; }
    }

    async function iniciar() {
        if (!urlHttps(pingUrl) || !urlHttps(pauseUrl) || !apiKey || intervaloMs < 10_000 || !fetchImpl) {
            return { ok: false, motivo: 'configuração ausente ou inválida' };
        }
        if (!(await enviar(pingUrl))) return { ok: false, motivo: 'primeiro heartbeat não foi aceite' };
        iniciado = true;
        timer = agendarIntervalo(() => { void enviar(pingUrl); }, intervaloMs);
        return { ok: true };
    }

    /** @param {boolean} sucesso */
    async function terminar(sucesso) {
        if (timer !== null) { cancelarIntervalo(timer); timer = null; }
        if (!iniciado) return { ok: false, motivo: 'heartbeat não iniciado' };
        if (inFlight) await inFlight;
        if (!sucesso) {
            const urlFalha = `${/** @type {string} */ (pingUrl).replace(/\/$/, '')}/fail`;
            return { ok: await enviar(urlFalha), motivo: 'execução terminou sem sucesso' };
        }
        const pingOk = await enviar(/** @type {string} */ (pingUrl));
        let pausaOk = false;
        const controlador = new AbortController();
        const limite = setTimeout(() => controlador.abort(), timeoutMs);
        try {
            const resposta = await fetchImpl(/** @type {string} */ (pauseUrl), {
                method: 'POST', headers: { 'X-Api-Key': /** @type {string} */ (apiKey) }, body: '', signal: controlador.signal
            });
            pausaOk = resposta.ok;
            if (!pausaOk) log(`Não foi possível pausar o monitor (HTTP ${resposta.status}).`);
        } catch (_) { log('Não foi possível pausar o monitor por erro de rede ou timeout.'); }
        finally { clearTimeout(limite); iniciado = false; }
        return { ok: pingOk && pausaOk, motivo: pingOk && pausaOk ? '' : 'não foi possível encerrar o monitor com segurança' };
    }

    return { iniciar, terminar };
}

module.exports = { criarHeartbeat };
