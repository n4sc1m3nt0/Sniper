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
const path = require('node:path');
const { lerTurmasDaPagina, horariosPorPublicar } = require('./turmasDaPagina');
const { escreverPrivado, garantirPastaPrivada } = require('./escritaPrivada');

const PARAR = ['sessao_expirada', 'multiplos_separadores', 'servico_indisponivel'];

/** R562 (D491): a página tem turmas, ou diz que ainda não as há? @param {string} html */
const reconhecida = html => lerTurmasDaPagina(html).turmas.length > 0 || horariosPorPublicar(html);

/** Uma cópia da página que não se reconheceu, em `debug/` (fora do git, só para o dono: tem dados pessoais). Não poder guardar não pára a leitura. */
function guardarPaginaNoDebug(/** @type {string} */ codigo, /** @type {string} */ html) {
    try {
        garantirPastaPrivada('debug');
        escreverPrivado(path.join('debug', `pagina-${codigo.replace(/\D/g, '')}.html`), html);
    } catch { /* fica só o motivo na proposta */ }
}

/**
 * @param {import('playwright').Page} page
 * @param {{ pausaMs?: number, esperar?: (ms: number) => Promise<void>, log?: (mensagem: string) => void,
 *   garantirLista?: typeof garantirNaListaDeInscricoes, entrar?: typeof entrarNaPaginaDaUC, classificar?: typeof classificarEstadoPagina,
 *   obterFeed?: typeof obterFeedBruto, guardarPagina?: (codigo: string, html: string) => void }} [opcoes]
 * @returns {import('./lerPlataforma').FonteDeLeitura}
 */
function fonteBrowser(page, {
    pausaMs = 2000,
    esperar = ms => new Promise(resolve => setTimeout(resolve, ms)),
    log = () => {},
    garantirLista = garantirNaListaDeInscricoes,
    entrar = entrarNaPaginaDaUC,
    classificar = classificarEstadoPagina,
    obterFeed = obterFeedBruto,
    guardarPagina = guardarPaginaNoDebug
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
            let html = await page.content();
            if (!reconhecida(html)) { // R562: a página pode ter sido lida a meio; vê-se outra vez antes de concluir
                await esperar(pausaMs);
                html = await page.content();
                if (!reconhecida(html)) guardarPagina(uc.codigo, html);
            }
            const feed = await obterFeed(page);
            await esperar(pausaMs);
            return { html, feed };
        }
    };
}

module.exports = { fonteBrowser };
