const { comLimite, ficouPreso } = require('./limite');
const { paginaMorta } = require('./navegador');
const { servidorNaoAtende } = require('./estadoHttp');

/** Tão perto da hora, um pedido lento atrasava o começo das rondas: a sessão já não se renova. */
const SOSSEGO_ANTES_MS = 10_000;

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
 *   agora?: () => number, pausaPedidaMs?: () => number, esperarFn?: (ms: number, signal?: AbortSignal) => Promise<void>, reabrir?: (erro: unknown) => Promise<any>, limiteMs?: number }} opcoes
 *   `reabrir` (R546): devolve uma página nova, quando esta morreu ou ficou presa; recebe o erro, para saber porquê
 */
async function aquecerSessao({ page, alvoMs, offsetMs = 0, intervaloMs = 30_000, signal, recuperarSessao, log = (_mensagem) => {}, agora = Date.now, esperarFn = esperar, pausaPedidaMs = () => 0, reabrir, limiteMs = 12_000 }) {
    if (!Number.isFinite(alvoMs)) return;
    log(`Sessão aquecida; a aguardar abertura durante até ${Math.max(0, Math.ceil((alvoMs - (agora() + offsetMs)) / 60000))} min.`);

    while (!signal?.aborted) {
        const faltam = alvoMs - (agora() + offsetMs);
        if (faltam <= 0) break;
        await esperarFn(Math.min(intervaloMs, faltam), signal);
        if (signal?.aborted || alvoMs <= agora() + offsetMs) break;
        if (intervaloMs > SOSSEGO_ANTES_MS && alvoMs - (agora() + offsetMs) < SOSSEGO_ANTES_MS) continue;

        if (pausaPedidaMs() > 0) continue; // R551: o site pediu para esperar

        try {
            const resposta = await comLimite(Promise.resolve(page.evaluate(async () => {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 8000);
                try {
                    const response = await fetch('/nonio/', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
                    return { status: response.status, url: response.url };
                } finally { clearTimeout(timer); }
            })), limiteMs, 'o keep-alive');
            if (/\/login(?:\.do)?(?:$|[?#])/i.test(resposta.url || '')) {
                log('Keep-alive detetou sessão expirada; a renovar sessão durante o aquecimento.');
                await /** @type {any} */ (page).goto(resposta.url, { waitUntil: 'domcontentloaded', timeout: Math.max(1000, Math.min(15_000, alvoMs - (agora() + offsetMs))) });
                await /** @type {() => Promise<unknown>} */ (recuperarSessao)();
            } else if (servidorNaoAtende(resposta.status)) {
                log(`Keep-alive recebeu HTTP ${resposta.status}; vou tentar novamente no próximo intervalo.`);
            } else {
                log('Keep-alive concluído; sessão ativa.');
            }
        } catch (err) {
            if (signal?.aborted) break;
            // O tempo limite do Playwright conta como presa: a página fica com esse pedido pendurado, e as rondas começavam à espera dela.
            if (reabrir && (ficouPreso(err) || paginaMorta(page, err) || /** @type {Error} */ (err)?.name === 'TimeoutError')) {
                log(`A página do browser deixou de responder (${/** @type {Error} */ (err).message}); vou abrir outra.`);
                try { page = await reabrir(err); log('Página nova pronta; sessão ativa.'); } catch (erro) { log(`Ainda não consegui reabrir (${/** @type {Error} */ (erro).message}); vou tentar novamente no próximo intervalo.`); }
            } else log(`Keep-alive falhou (${/** @type {Error} */ (err).message}); vou tentar novamente no próximo intervalo.`);
        }
    }
}

module.exports = { aquecerSessao, esperar };
