'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { comLimite } = require('./limite');
const { semPalavraPasse } = require('./redeSemSegredos');
const { ehPedidoDeGravacao } = require('./latencia');

/** R546: uma captura que falha (uma letra que não chega, o disco cheio) não pode impedir o «Gravar»; fica o que se conseguiu, e o porquê no registo. */
const LIMITE_DA_CAPTURA_MS = 1500;

/** Corre na página: as turmas marcadas em «Inscrever» (o HTML guardado não diz o que se marcou depois de a página abrir). */
/* node:coverage ignore next 4 */
function caixasMarcadas() {
    return [...document.querySelectorAll('input[name="inscrever"]:checked')].map(c => (c.closest('tr')?.cells[0]?.textContent ?? '').replace(/\s+/g, ' ').trim());
}

/** @param {unknown} valor */
function nomeSeguro(valor) {
    return String(valor).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'UC';
}

/** @param {string} valor */
function urlSemQuery(valor) {
    try {
        const url = new URL(valor);
        return `${url.origin}${url.pathname}`;
    } catch (_) { return '[url inválido]'; }
}

// Pasta onde ficam as evidências das gravações reais. Escrita só aqui: o
// `limpar` importa esta constante para a deixar em paz (D36). O parâmetro
// `diretorio` serve só para os testes; em produção ninguém o passa.
const PASTA_EVIDENCIAS = path.join('debug', 'evidencias-gravacao');

/**
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {{ uc: unknown, turmas: string[], diretorio?: string }} opcoes
 */
function criarEvidenciaGravacao(page, { uc, turmas, diretorio = PASTA_EVIDENCIAS }) {
    try { fs.mkdirSync(diretorio, { recursive: true, mode: 0o700 }); } catch (_) { /* R546: sem pasta não há evidência, mas há inscrição */ } // C5.1d (N5): só do dono (o umask pode só tirar)
    const id = `${Date.now()}-${randomUUID().slice(0, 8)}-${nomeSeguro(uc)}-${nomeSeguro(turmas.join('+'))}`;
    /** @type {{ html: string | null, screenshot: string | null, marcadas?: string[], estadoHttp: any, urlFinal: string, mensagens: string[] } | null} */
    let antes = null;
    /** @type {{ metodo: string, caminho: string, status: number } | null} */
    let resposta = null;
    let encerrada = false;

    const aoReceberResposta = (/** @type {any} */ response) => {
        try {
            const pedido = response.request();
            const url = new URL(pedido.url());
            if (!ehPedidoDeGravacao(pedido.method(), pedido.url())) return;
            resposta = { metodo: 'POST', caminho: url.pathname, status: response.status() };
        } catch (_) { /* resposta não legível: o registo final mostra status null */ }
    };

    /** R554: uma imagem da página inteira leva 150 ms, à volta de cada «Gravar». Só se tira do que correu mal; o HTML guarda-se sempre. @param {string} momento @param {boolean} comImagem */
    async function snapshot(momento, comImagem) {
        const htmlNome = `${id}-${momento}.html`;
        const screenshotNome = `${id}-${momento}.png`;
        /** @type {string[]} */
        const falhas = [];
        /** @param {string} oque @param {() => Promise<void>} captar */
        const tentar = async (oque, captar) => {
            try { await comLimite(captar(), LIMITE_DA_CAPTURA_MS + 500, oque); return true; } catch (err) { falhas.push(`${oque}: ${/** @type {Error} */ (err).message.split('\n')[0]}`); return false; }
        };
        const temHtml = await tentar('o HTML', async () => { const html = semPalavraPasse(await page.content()); fs.writeFileSync(path.join(diretorio, htmlNome), html, { mode: 0o600 }); });
        const temPng = comImagem && await tentar('a imagem', async () => {
            const ficheiroPng = path.join(diretorio, screenshotNome);
            await page.screenshot({ path: ficheiroPng, fullPage: true, timeout: LIMITE_DA_CAPTURA_MS });
            fs.chmodSync(ficheiroPng, 0o600); // C5.1d (N5): o PNG de página inteira mostra o que o site mostra; fica só do dono, como o HTML
        });
        return { html: temHtml ? htmlNome : null, screenshot: temPng ? screenshotNome : null, ...(falhas.length ? { falhas } : {}) };
    }

    return {
        /** @param {{ estadoHttp?: any, urlFinal?: string, mensagens?: string[] }} [dados] */
        async antes({ estadoHttp = null, urlFinal = page.url(), mensagens = [] } = {}) {
            if (antes) throw new Error('A evidência da gravação já foi iniciada.');
            page.on('response', aoReceberResposta);
            const marcadas = await comLimite(Promise.resolve(page.evaluate?.(caixasMarcadas)), 500, 'as caixas marcadas').catch(() => null);
            antes = {
                ...(await snapshot('antes', false)),
                ...(marcadas ? { marcadas } : {}),
                estadoHttp,
                urlFinal: urlSemQuery(urlFinal),
                mensagens: [...new Set(mensagens.map(m => String(m).replace(/\s+/g, ' ').trim()).filter(Boolean))]
            };
            return antes;
        },
        /** @param {{ estadoHttp?: any, urlFinal?: string, mensagens?: string[] }} [dados] */
        async depois({ estadoHttp = null, urlFinal = page.url(), mensagens = [] } = {}) {
            if (!antes) throw new Error('Falta capturar a evidência antes de gravar.');
            if (encerrada) throw new Error('A evidência da gravação já foi encerrada.');
            try {
                const depois = {
                    ...(await snapshot('depois', !(estadoHttp >= 200 && estadoHttp < 400) || mensagens.length > 0)),
                    estadoHttp,
                    urlFinal: urlSemQuery(urlFinal),
                    mensagens: [...new Set(mensagens.map(m => String(m).replace(/\s+/g, ' ').trim()).filter(Boolean))]
                };
                const registo = {
                    uc,
                    turmas,
                    antes,
                    depois,
                    resposta,
                    urlFinal: depois.urlFinal,
                    mensagens: depois.mensagens
                };
                try { fs.writeFileSync(path.join(diretorio, `${id}.json`), `${JSON.stringify(registo, null, 2)}\n`, { mode: 0o600 }); } catch (_) { /* R546: já se gravou no site; perder o registo não é falhar */ }
                return registo;
            } finally {
                page.off('response', aoReceberResposta);
                encerrada = true;
            }
        },
        cancelar() {
            if (!encerrada) page.off('response', aoReceberResposta);
            encerrada = true;
        }
    };
}

module.exports = { criarEvidenciaGravacao, urlSemQuery, PASTA_EVIDENCIAS };
