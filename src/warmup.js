/**
 * @param {number} ms
 * @param {AbortSignal} [signal]
 * @returns {Promise<void>}
 */
function esperar(ms, signal) {
    return new Promise(resolve => {
        let terminou = false;
        const concluir = () => {
            if (terminou) return;
            terminou = true;
            clearTimeout(timer);
            signal?.removeEventListener('abort', concluir);
            resolve();
        };
        const timer = setTimeout(concluir, ms);
        if (signal?.aborted) concluir();
        else signal?.addEventListener('abort', concluir, { once: true });
    });
}

/**
 * @param {{ page: { evaluate: Function, goto?: Function }, alvoMs: number, offsetMs?: number, intervaloMs?: number,
 *   signal?: AbortSignal, recuperarSessao?: () => Promise<unknown>, log?: (mensagem: string) => void,
 *   agora?: () => number, esperarFn?: (ms: number, signal?: AbortSignal) => Promise<void> }} opcoes
 */
async function aquecerSessao({ page, alvoMs, offsetMs = 0, intervaloMs = 30_000, signal, recuperarSessao, log = (_mensagem) => {}, agora = Date.now, esperarFn = esperar }) {
    if (!Number.isFinite(alvoMs)) return;
    log(`Sessão aquecida; a aguardar abertura durante até ${Math.max(0, Math.ceil((alvoMs - (agora() + offsetMs)) / 60000))} min.`);

    while (!signal?.aborted) {
        const faltam = alvoMs - (agora() + offsetMs);
        if (faltam <= 0) break;
        await esperarFn(Math.min(intervaloMs, faltam), signal);
        if (signal?.aborted || alvoMs <= agora() + offsetMs) break;

        try {
            const resposta = await page.evaluate(async () => {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 8000);
                try {
                    const response = await fetch('/nonio/', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
                    return { status: response.status, url: response.url };
                } finally { clearTimeout(timer); }
            });
            if (/\/login(?:\.do)?(?:$|[?#])/i.test(resposta.url || '')) {
                log('Keep-alive detetou sessão expirada; a renovar sessão durante o aquecimento.');
                await /** @type {any} */ (page).goto(resposta.url, { waitUntil: 'domcontentloaded', timeout: 15000 });
                await /** @type {() => Promise<unknown>} */ (recuperarSessao)();
            } else if (resposta.status >= 500) {
                log(`Keep-alive recebeu HTTP ${resposta.status}; vou tentar novamente no próximo intervalo.`);
            } else {
                log('Keep-alive concluído; sessão ativa.');
            }
        } catch (err) {
            if (!signal?.aborted) log(`Keep-alive falhou (${/** @type {Error} */ (err).message}); vou tentar novamente no próximo intervalo.`);
        }
    }
}

module.exports = { aquecerSessao, esperar };
