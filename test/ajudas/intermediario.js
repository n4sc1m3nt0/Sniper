'use strict';
// R546: um intermediário entre o bot e o mock, só nesta máquina, para fazer ao bot o que uma rede ou um servidor maus fazem: um pedido que nunca tem resposta,
// uma resposta trocada, um corte a meio. O mock fica como está.
const http = require('node:http');

/**
 * @typedef {{ metodo: string, caminho: string, corpo: string }} Pedido
 * @typedef {{ mudo?: boolean, depois?: boolean, estado?: number, html?: string, destino?: string, cookie?: string }} Resposta
 *   `mudo`: não responde nunca (com `depois`, o mock recebe o pedido na mesma: o servidor gravou, mas o browser não soube); `estado`/`html`: responde isto sem chegar ao mock
 */
/**
 * @param {() => string} base o endereço do mock (lê-se a cada pedido: o mock pode mudar de um teste para o outro)
 * @param {(p: Pedido, n: number) => (Resposta | undefined | void | Promise<Resposta | undefined | void>)} regra `n`: a quantas vai este método e caminho (1 = a primeira)
 */
async function criarIntermediario(base, regra) {
    /** @type {Pedido[]} */
    const pedidos = [];
    const servidor = http.createServer(async (req, res) => {
        /** @type {Buffer[]} */
        const partes = [];
        for await (const parte of req) partes.push(/** @type {Buffer} */ (parte));
        const pedido = { metodo: String(req.method), caminho: String(req.url), corpo: Buffer.concat(partes).toString('utf8') };
        pedidos.push(pedido);
        const n = pedidos.filter(p => p.metodo === pedido.metodo && p.caminho === pedido.caminho).length;
        const r = await regra(pedido, n) ?? {};
        if (r.mudo && !r.depois) return;
        if (r.estado) {
            res.writeHead(r.estado, { 'Content-Type': 'text/html; charset=utf-8', ...(r.destino ? { Location: r.destino } : {}), ...(r.cookie ? { 'Set-Cookie': r.cookie } : {}) });
            res.end(r.html ?? '');
            return;
        }
        const alvo = new URL(base());
        const adiante = http.request({ host: alvo.hostname, port: alvo.port, path: req.url, method: req.method, headers: { ...req.headers, host: alvo.host } }, resposta => {
            if (r.mudo) { resposta.resume(); return; }
            res.writeHead(resposta.statusCode ?? 502, resposta.headers);
            resposta.pipe(res);
        });
        adiante.on('error', () => res.destroy());
        adiante.end(pedido.corpo);
    });
    await new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve(undefined)));
    const { port } = /** @type {import('node:net').AddressInfo} */ (servidor.address());
    return {
        base: `http://127.0.0.1:${port}`,
        porta: port,
        pedidos,
        /** @param {string} metodo @param {string} inicio */
        quantos: (metodo, inicio) => pedidos.filter(p => p.metodo === metodo && p.caminho.startsWith(inicio)).length,
        fechar: () => { servidor.closeAllConnections(); servidor.close(); }
    };
}

module.exports = { criarIntermediario };
