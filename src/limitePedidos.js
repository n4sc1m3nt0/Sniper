const { performance } = require('node:perf_hooks');

function criarLimitadorPedidos({ maxPorSegundo = 2, agora = () => performance.now(), esperar = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
    if (!Number.isFinite(maxPorSegundo) || maxPorSegundo <= 0 || maxPorSegundo > 10) {
        throw new Error('INFORESTUDANTE_MAX_PEDIDOS_POR_SEGUNDO tem de estar entre 0 e 10.');
    }
    const intervaloMs = 1000 / maxPorSegundo + 10;
    let ultimaPartida = -Infinity;
    let fila = Promise.resolve();
    function aguardar() {
        const turno = fila.then(async () => {
            const atraso = Math.max(0, ultimaPartida + intervaloMs - agora());
            if (atraso > 0) await esperar(atraso);
            ultimaPartida = agora();
            return ultimaPartida;
        });
        fila = turno.catch(() => {});
        return turno;
    }
    return { aguardar, maxPorSegundo, intervaloMs };
}

async function instalarLimitadorPedidos(page, opcoes = {}) {
    const limitador = criarLimitadorPedidos(opcoes);
    const handler = async route => {
        try {
            await limitador.aguardar();
            await route.continue();
        } catch (_) {
            await route.abort().catch(() => {});
        }
    };
    await page.route('**/*', handler);
    return { limitador, remover: () => page.unroute('**/*', handler) };
}

module.exports = { criarLimitadorPedidos, instalarLimitadorPedidos };
