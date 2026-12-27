'use strict';
/**
 * R546 (D470): o browser do `inscrever`, que se reabre sozinho. Um separador que rebenta, uma janela que o dono fecha ou um pedido que fica pendurado já não
 * acabam com a inscrição: abre-se uma página nova (milésimos de segundo) ou, se o browser morreu, um browser novo (poucos segundos).
 * Regra 5: uma aba só. A antiga fecha-se sempre antes de abrir a nova; se não fechar, fecha-se o browser inteiro.
 */
const { comLimite, ficouPreso } = require('./limite');

const MORTA = /has been closed|target crashed|page crashed|browser has(?: been)? disconnected/i;
/** Os ficheiros que só dão aspeto à página. Os guiões (`script`) nunca se cortam: é um deles que desmarca a outra turma. */
const SO_ASPETO = new Set(['stylesheet', 'font', 'image', 'media']);

/**
 * R551: as imagens e as letras são quase metade dos pedidos ao site e nada do que o sniper lê ou carrega depende delas (uma ligação feita só de uma imagem continua
 * a ter tamanho e a poder carregar-se). Desligam-se no próprio browser: cortá-las pedido a pedido (`route`) desligava também a cache.
 * R554: o estilo do site vai buscar as letras do Google, e os guiões da página esperavam por ele; sem o endereço, a resposta é imediata.
 */
const SEM_IMAGENS = ['--blink-settings=imagesEnabled=false', '--disable-remote-fonts', '--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND,MAP fonts.gstatic.com ~NOTFOUND'];

/**
 * R555 (D481): cada página do site pede os eventos do calendário (`actualizaDados`), que o sniper não usa, e o pedido seguinte da sessão demora mais enquanto o
 * servidor trata desse (nos registos reais, 0,1 a 0,3 s por página). A página recebe um calendário vazio, sem ir ao servidor. Faz-se dentro da página, porque
 * o `route` do Playwright desligava a cache. Só apanha o `fetch(url)` da página: o horário que o sniper pede (`horarios.js`) leva opções e segue.
 * @template T
 * @param {T} contexto o contexto do browser, antes de abrir páginas
 * @returns {Promise<T>}
 */
async function semCalendario(contexto) {
    try { // uma poupança nunca impede a inscrição: se não der, as páginas ficam com o calendário
        /* node:coverage ignore next 7 */ // corre no browser
        await /** @type {any} */ (contexto).addInitScript(() => {
            const pedir = window.fetch;
            window.fetch = function (/** @type {any} */ url, /** @type {any} */ opcoes) {
                if (opcoes === undefined && typeof url === 'string' && /\?(?:.*&)?method=actualizaDados(?:&|$)/.test(url)) return Promise.resolve(new Response('[]', { headers: { 'Content-Type': 'application/json' } }));
                return pedir.call(window, url, opcoes);
            };
        });
    } catch (_) { /* segue com ele */ }
    return contexto;
}

/** A página (ou o browser) deixou de existir: nada do que se lhe peça volta a funcionar. @param {any} page @param {unknown} [erro] */
function paginaMorta(page, erro) {
    try { if (page?.isClosed?.()) return true; } catch (_) { return true; }
    return MORTA.test(String(/** @type {any} */ (erro)?.message ?? ''));
}

/**
 * @param {{ lancar: () => Promise<any>, abrirContexto: (browser: any) => Promise<any>, aoAbrir?: (page: any) => void, baseUrl: string, log?: (m: string) => void, sinal?: AbortSignal, fecharEmMs?: number, lancarEmMs?: number, contextoEmMs?: number, cortarEmMs?: number }} opcoes
 *   `aoAbrir`: o que se liga a cada página nova (as medições)
 */
function criarNavegador({ lancar, abrirContexto, aoAbrir = () => {}, baseUrl, log = () => {}, sinal, fecharEmMs = 5000, lancarEmMs = 45_000, contextoEmMs = 15_000, cortarEmMs = 2000 }) {
    /** @type {any} */ let browser = null;
    /** @type {any} */ let contexto = null;
    /** @type {any} */ let pagina = null;
    let semAspeto = false;
    let fechado = false;
    /** Depois do fim, ou de um pedido de paragem, não se abre mais nada. */
    const acabou = () => fechado || Boolean(sinal?.aborted);

    const largarBrowser = async () => {
        const antigo = browser;
        browser = contexto = pagina = null;
        if (antigo) await comLimite(Promise.resolve(antigo.close()), fecharEmMs, 'fechar o browser').catch(erro => log(`Erro ao fechar o browser: ${erro.message}`));
    };

    /** Os ficheiros de aspeto de outros sites (o estilo do InforEstudante vem de apps.uc.pt) podem ficar pendurados e prender a página inteira. */
    const cortarAspeto = async () => {
        if (!semAspeto || !contexto) return;
        const casa = new URL(baseUrl).host;
        // Com limite: o Playwright espera pela resposta de cada página aberta, e uma que congelou nunca responde. O corte fica pedido e vale para as seguintes.
        await comLimite(contexto.route((/** @type {URL} */ url) => url.host !== casa, (/** @type {any} */ rota) => (SO_ASPETO.has(rota.request().resourceType()) ? rota.abort() : rota.continue())), cortarEmMs, 'cortar os estilos').catch(() => {});
    };

    /** O browser, com limite de tempo. O que chegue depois dele fecha-se: ficavam dois vivos. */
    const lancarBrowser = async () => {
        const aCaminho = lancar();
        try { return await comLimite(aCaminho, lancarEmMs, 'abrir o browser'); } catch (erro) {
            aCaminho.then(b => b.close()).catch(() => {});
            throw ficouPreso(erro) ? new Error(/** @type {Error} */ (erro).message) : erro; // não foi uma página que ficou presa
        }
    };

    /** @type {Promise<any>} */
    let fila = Promise.resolve();
    /** Abre a página. Da 2.ª vez em diante fecha primeiro a anterior. Um pedido de cada vez: dois ao mesmo tempo abriam dois browsers. @returns {Promise<any>} */
    function abrir() {
        const vez = fila.then(abrirUma);
        fila = vez.catch(() => {});
        return vez;
    }

    async function abrirUma() {
        if (acabou()) throw new Error('o browser já foi fechado');
        if (pagina) {
            const antiga = pagina;
            pagina = null;
            if (!antiga.isClosed()) await comLimite(Promise.resolve(antiga.close()), fecharEmMs, 'fechar a página').catch(largarBrowser);
        }
        if (browser && !browser.isConnected()) await largarBrowser();
        for (const ultima of [false, true]) {
            try {
                browser ??= await lancarBrowser();
                if (acabou()) throw new Error('o browser já foi fechado');
                if (!contexto) { contexto = await comLimite(abrirContexto(browser), contextoEmMs, 'abrir o contexto'); await cortarAspeto(); }
                pagina = await comLimite(contexto.newPage(), 15_000, 'abrir a página');
                break;
            } catch (erro) {
                await largarBrowser();
                if (ultima || acabou()) throw erro;
            }
        }
        aoAbrir(pagina);
        return pagina;
    }

    return {
        abrir,
        get contexto() { return contexto; },
        /** Daqui em diante não se espera pelo aspeto que vem de outros sites. Só se liga depois de uma página ter ficado presa: desliga a cache do browser. */
        async semAspetoDeFora() {
            if (semAspeto) return;
            semAspeto = true;
            log('Uma página ficou presa: daqui em diante não espero pelos estilos nem pelas imagens que vêm de outros sites.');
            await cortarAspeto();
        },
        async fechar() { fechado = true; await largarBrowser(); }
    };
}

module.exports = { criarNavegador, paginaMorta, semCalendario, SEM_IMAGENS };
