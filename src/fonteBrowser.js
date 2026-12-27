'use strict';
/**
 * I2c-2 (C3.10): a fonte de leitura com o browser (Playwright), para o `lerPlataforma`. SÓ LEITURA: a página da lista, a página de cada UC e o
 * feed de horários; nunca clica em «Gravar» nem marca caixas. Reutiliza o que o `configurar` já usa (`entrarNaPaginaDaUC`,
 * `garantirNaListaDeInscricoes`, `classificarEstadoPagina`, `obterFeedBruto`); os ajudantes são injetáveis para a lógica se testar sem Chromium.
 *
 * Pressupõe que a página já fez login e está na lista de inscrições (o `ler-plataforma-cli.js` trata disso). Uma sessão, uma aba, uma UC de cada vez
 * (regra 5), com uma pausa entre UCs. Os erros levam um `motivo` (o `lerPlataforma` pára em `sessao_expirada`, `multiplos_separadores` e
 * `servico_indisponivel`) e nunca levam o texto da página.
 */
const { entrarNaPaginaDaUC, garantirNaListaDeInscricoes, classificarEstadoPagina } = require('./nucleo');
const { obterFeedBruto } = require('./horarios');
const { foiPausaPedida } = require('./ritmo');

const PARAR = ['sessao_expirada', 'multiplos_separadores', 'servico_indisponivel'];

/**
 * @param {import('playwright').Page} page
 * @param {{ pausaMs?: number, esperar?: (ms: number) => Promise<void>, log?: (mensagem: string) => void,
 *   garantirLista?: typeof garantirNaListaDeInscricoes, entrar?: typeof entrarNaPaginaDaUC, classificar?: typeof classificarEstadoPagina,
 *   obterFeed?: typeof obterFeedBruto }} [opcoes]
 * @returns {import('./lerPlataforma').FonteDeLeitura}
 */
function fonteBrowser(page, {
    pausaMs = 2000,
    esperar = ms => new Promise(resolve => setTimeout(resolve, ms)),
    log = () => {},
    garantirLista = garantirNaListaDeInscricoes,
    entrar = entrarNaPaginaDaUC,
    classificar = classificarEstadoPagina,
    obterFeed = obterFeedBruto
} = {}) {
    return {
        lista: () => page.content(),
        pagina: async uc => {
            /** R552: a pausa que o site pediu pára a leitura, como o site em baixo. @param {unknown} erro @returns {never} */
            const parar = erro => { throw foiPausaPedida(erro) ? Object.assign(/** @type {Error} */ (erro), { motivo: 'servico_indisponivel' }) : erro; };
            await garantirLista(page, log).catch(parar);
            if (!(await entrar(page, { nome: uc.nome }, log).catch(parar))) throw Object.assign(new Error('pagina-nao-abriu'), { motivo: 'pagina-nao-abriu' });
            const estado = await classificar(page);
            if (PARAR.includes(estado)) throw Object.assign(new Error(estado), { motivo: estado });
            const html = await page.content();
            const feed = await obterFeed(page);
            await esperar(pausaMs);
            return { html, feed };
        }
    };
}

module.exports = { fonteBrowser };
