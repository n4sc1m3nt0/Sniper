'use strict';
/**
 * Último estado HTTP de cada página (só pedidos de navegação), partilhado por `nucleo.js` e `login.js`
 * (um módulo à parte para não haver import circular entre os dois). Ronda 66 (D60): permite falhar logo
 * quando o servidor responde 5xx, em vez de clicar num link que não existe na página de erro.
 */
const ESTADO_HTTP_POR_PAGINA = new WeakMap();
const PAGINAS_COM_OBSERVADOR_HTTP = new WeakSet();

/**
 * Começa a registar o estado HTTP das navegações da página (idempotente).
 * @param {any} page a página do Playwright (ou um duplo de teste)
 */
function observarEstadoHttp(page) {
    if (!page || typeof page.on !== 'function' || PAGINAS_COM_OBSERVADOR_HTTP.has(page)) return;
    PAGINAS_COM_OBSERVADOR_HTTP.add(page);
    page.on('response', (/** @type {any} */ response) => {
        try {
            const pedido = response.request();
            if (pedido.isNavigationRequest && !pedido.isNavigationRequest()) return;
            ESTADO_HTTP_POR_PAGINA.set(page, response.status());
        } catch (_) { /* alguns doubles de teste não expõem request() */ }
    });
}

/** @param {any} page @param {number} estado */
function registarEstadoHttp(page, estado) { ESTADO_HTTP_POR_PAGINA.set(page, estado); }

/** @param {any} page @returns {number | undefined} */
function estadoHttpDaPagina(page) { return ESTADO_HTTP_POR_PAGINA.get(page); }

/** Uma resposta que é do servidor aflito e não a página pedida: um 5xx ou (R551) um 429, demasiados pedidos. @param {number} estado */
const servidorNaoAtende = estado => estado === 429 || (estado >= 500 && estado <= 599);

/**
 * Lança já se a última navegação da página teve resposta 5xx ou 429. A mensagem diz «HTTP 5xx», que o
 * `classificarErro` reconhece como `servico_indisponivel` (503) ou `erro_servidor`.
 * @param {any} page
 * @param {string} onde onde o bot estava, para a mensagem
 */
function exigirServidorDisponivel(page, onde) {
    const estado = estadoHttpDaPagina(page);
    if (typeof estado === 'number' && servidorNaoAtende(estado)) {
        throw new Error(`servidor indisponível (HTTP ${estado}) ${onde}`);
    }
}

module.exports = { observarEstadoHttp, registarEstadoHttp, estadoHttpDaPagina, exigirServidorDisponivel, servidorNaoAtende };
