/** @param {string} url */
async function sincronizarRelogioServidor(url, { fetchImpl = globalThis.fetch, timeoutMs = 4000, agora = Date.now } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const inicio = agora();
    try {
        const resposta = await fetchImpl(url, { method: 'HEAD', cache: 'no-store', signal: controller.signal });
        const fim = agora();
        const cabecalho = resposta.headers?.get?.('date');
        const servidorMs = cabecalho ? Date.parse(cabecalho) : NaN;
        if (!Number.isFinite(servidorMs)) return { sincronizado: false, offsetMs: 0, motivo: 'resposta sem cabeçalho Date válido' };
        const meioDoPedido = inicio + (fim - inicio) / 2;
        return { sincronizado: true, offsetMs: servidorMs - meioDoPedido, servidorEm: new Date(servidorMs).toISOString() };
    } catch (err) {
        return { sincronizado: false, offsetMs: 0, motivo: controller.signal.aborted ? `timeout após ${timeoutMs} ms` : /** @type {Error} */ (err).message };
    } finally {
        clearTimeout(timer);
    }
}

module.exports = { sincronizarRelogioServidor };
