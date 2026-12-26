/**
 * @param {unknown} metodo
 * @param {string} url
 */
function ehPedidoDeGravacao(metodo, url) {
    if (String(metodo || '').toUpperCase() !== 'POST') return false;
    try { return /(?:gravar|inscrever)\.do$/i.test(new URL(url).pathname); } catch (_) { return false; }
}

/**
 * @param {import('playwright').Page | null} page sem ela, liga-se depois com `ligar` (R546)
 * @param {{ agora?: () => number, monotono?: () => number, log?: (mensagem: string) => void }} [opcoes]
 */
function instrumentarLatencia(page, { agora = Date.now, monotono = () => Number(process.hrtime.bigint()) / 1e6, log = (_mensagem) => {} } = {}) {
    const aberturaPorUC = new Map();
    /** @type {{ uc: string, detetadaEm: string, gravadaEm: string, latenciaMs: number }[]} */
    const metricas = [];
    /** @type {string | null} */
    let ucAtual = null;
    const ligar = (/** @type {import('playwright').Page} */ p) => p.on('request', pedido => {
        if (!ucAtual || !ehPedidoDeGravacao(pedido.method?.(), pedido.url?.())) return;
        const abertura = aberturaPorUC.get(ucAtual);
        if (!abertura || metricas.some(m => m.uc === ucAtual)) return;
        const latenciaMs = Math.max(0, Math.round(monotono() - abertura.monotono));
        const metrica = { uc: ucAtual, detetadaEm: new Date(abertura.parede).toISOString(), gravadaEm: new Date(agora()).toISOString(), latenciaMs };
        metricas.push(metrica);
        log(`[${ucAtual}] Latência entre deteção de inscrições abertas e primeiro POST de gravação: ${latenciaMs} ms.`);
    });
    if (page) ligar(page);
    return {
        metricas,
        ligar,
        /** @param {string} nome */
        definirUC(nome) { ucAtual = nome; },
        /** @param {string} nome */
        marcarAberta(nome) {
            if (!aberturaPorUC.has(nome)) aberturaPorUC.set(nome, { parede: agora(), monotono: monotono() });
        }
    };
}

module.exports = { instrumentarLatencia, ehPedidoDeGravacao };
