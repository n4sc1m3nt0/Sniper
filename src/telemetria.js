/** @param {string} url */
function caminhoSeguro(url) {
    try { return new URL(url).pathname.replace(/\d{5,}/g, '[id]'); }
    catch (_) { return '[url inválido]'; }
}

/**
 * @param {any} [page] a página do Playwright (ou um duplo de teste); sem ela, liga-se depois com `ligar`
 * @param {() => number} [agora]
 */
function instrumentarPedidos(page, agora = Date.now) {
    const inicioPorPedido = new WeakMap();
    /** @type {{ em: string, metodo: string, caminho: string, tipo: string, status: number | null, duracaoMs: number, erro: string | null }[]} */
    const metricas = [];
    const tarefasPendentes = new Set();
    const registar = async (/** @type {any} */ pedido, falhou = false) => {
        const inicio = inicioPorPedido.get(pedido);
        if (inicio === undefined) return;
        inicioPorPedido.delete(pedido);
        /** @type {any} */
        let resposta = null;
        try { resposta = await pedido.response(); } catch (_) { /* pedido interrompido */ }
        const falha = falhou ? pedido.failure?.()?.errorText : null;
        metricas.push({
            em: new Date(inicio).toISOString(),
            metodo: pedido.method?.() || 'GET',
            caminho: caminhoSeguro(pedido.url?.() || ''),
            tipo: pedido.resourceType?.() || 'other',
            status: resposta?.status?.() ?? null,
            duracaoMs: Math.max(0, agora() - inicio),
            erro: falha ? String(falha).replace(/https?:\/\/\S+/g, '[url]') : null
        });
    };
    const terminar = (/** @type {any} */ pedido, /** @type {boolean} */ falhou) => {
        const tarefa = registar(pedido, falhou).finally(() => tarefasPendentes.delete(tarefa));
        tarefasPendentes.add(tarefa);
    };
    /** R546: também às páginas que se abram depois. @param {any} p */
    const ligar = p => {
        p.on('request', (/** @type {any} */ pedido) => inicioPorPedido.set(pedido, agora()));
        p.on('requestfinished', (/** @type {any} */ pedido) => terminar(pedido, false));
        p.on('requestfailed', (/** @type {any} */ pedido) => terminar(pedido, true));
    };
    if (page) ligar(page);
    return { metricas, ligar, finalizar: async () => { await Promise.all([...tarefasPendentes]); } };
}

module.exports = { instrumentarPedidos, caminhoSeguro };
