'use strict';
/**
 * O pedido que o browser faria ao carregar em «Gravar», tirado de uma página guardada e SEM REDE: o Chromium abre a página a partir do disco,
 * marca a turma, carrega no botão, e o pedido apanha-se e deita-se fora antes de sair. Serve de referência ao motor em raw HTTP (D546).
 * Dois travões: nenhum nome de site se resolve neste browser, e a única resposta que ele recebe é a página do disco.
 */
const { chromium } = require('playwright');

const SEM_REDE = ['--host-resolver-rules=MAP * ~NOTFOUND'];

/**
 * @param {string} html a página da cadeira, tal como foi guardada
 * @param {{ url: string, marcar?: string[], guioes?: (caminho: string) => string | null }} opcoes
 *   `url`: o endereço que a página tinha; `marcar`: os ids das turmas a escolher (sem nenhum, grava-se o que já lá está);
 *   `guioes`: o conteúdo dos guiões do site, quando os há (sem eles, a página funciona só com os que traz dentro)
 * @returns {Promise<{ metodo: string, url: string, tipo: string | null, corpo: string }>}
 */
async function pedidoDoGravar(html, { url, marcar = [], guioes = () => null }) {
    const browser = await chromium.launch({ args: SEM_REDE });
    try {
        const page = await browser.newPage();
        /** @type {(p: any) => void} */ let apanhou = () => {};
        const pedido = new Promise(resolve => { apanhou = resolve; });
        await page.route('**/*', rota => {
            const p = rota.request();
            if (p.isNavigationRequest() && p.method() === 'GET' && p.url() === url) return rota.fulfill({ contentType: 'text/html; charset=UTF-8', body: html });
            if (p.method() === 'POST' && p.isNavigationRequest()) apanhou({ metodo: 'POST', url: p.url(), tipo: p.headers()['content-type'] ?? null, corpo: p.postData() ?? '' });
            const guiao = p.resourceType() === 'script' ? guioes(new URL(p.url()).pathname) : null;
            return guiao === null ? rota.abort() : rota.fulfill({ contentType: 'text/javascript; charset=UTF-8', body: guiao });
        });
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        for (const id of marcar) await page.locator(`input[name="inscrever"][value="${id}"]`).check();
        await page.locator('#botaoGravar').click({ noWaitAfter: true });
        return await Promise.race([pedido, new Promise((_r, rejeitar) => { setTimeout(() => rejeitar(new Error('o «Gravar» não enviou nenhum pedido')), 5000).unref(); })]);
    } finally {
        await browser.close();
    }
}

module.exports = { pedidoDoGravar };
