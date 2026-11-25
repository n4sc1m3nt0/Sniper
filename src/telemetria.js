function caminhoSeguro(url) {
    try { return new URL(url).pathname.replace(/\d{5,}/g, '[id]'); }
    catch (_) { return '[url inválido]'; }
}

function instrumentarPedidos(page, agora = Date.now) {
    const inicioPorPedido = new WeakMap();
    const metricas = [];
    const tarefasPendentes = new Set();
    const registar = async (pedido, falhou = false) => {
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
    page.on('request', pedido => inicioPorPedido.set(pedido, agora()));
    const terminar = (pedido, falhou) => {
        const tarefa = registar(pedido, falhou).finally(() => tarefasPendentes.delete(tarefa));
        tarefasPendentes.add(tarefa);
    };
    page.on('requestfinished', pedido => terminar(pedido, false));
    page.on('requestfailed', pedido => terminar(pedido, true));
    return { metricas, finalizar: async () => { await Promise.all([...tarefasPendentes]); } };
}

module.exports = { instrumentarPedidos, caminhoSeguro };
