async function enviarPush(config, titulo, corpo, log = (_mensagem) => {}, fetchImpl = globalThis.fetch) {
    if (!config?.notificacao?.ativa || !config.notificacao.ntfyTopic) return false;
    const timeout = Number(config.notificacao.timeoutMs);
    const timeoutMs = Number.isFinite(timeout) && timeout > 0 ? timeout : 5000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const resposta = await fetchImpl(`https://ntfy.sh/${config.notificacao.ntfyTopic}`, {
            method: 'POST',
            headers: { Title: titulo },
            body: corpo,
            signal: controller.signal
        });
        if (!resposta.ok) {
            log(`Notificação "${titulo}" falhou: HTTP ${resposta.status}.`);
            return false;
        }
        return true;
    } catch (err) {
        const timeoutAtingido = controller.signal.aborted;
        log(`Não consegui enviar notificação "${titulo}"${timeoutAtingido ? ` (timeout de ${timeoutMs} ms)` : ''}: ${/** @type {Error} */ (err).message}`);
        return false;
    } finally {
        clearTimeout(timer);
    }
}

function enviarPushSemAguardar(config, titulo, corpo, log = (_mensagem) => {}, fetchImpl = globalThis.fetch) {
    void enviarPush(config, titulo, corpo, log, fetchImpl).catch(err => {
        log(`Falha inesperada ao enviar notificação "${titulo}": ${err.message}`);
    });
}

module.exports = { enviarPush, enviarPushSemAguardar };
