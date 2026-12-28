const { enviarEmail } = require('./email');

/** @typedef {(url: string, opcoes?: any) => Promise<{ ok: boolean, status: number }>} FetchMinimo o que o código usa do `fetch` (os testes injetam um duplo) */

const ESPERA_ATE_REPETIR_MS = 1500;

/**
 * Um cabeçalho HTTP só leva ASCII: com «ã» o byte sai em Latin-1 e o ntfy mostra «?».
 * Com acentos, o título vai em RFC 2047 («=?UTF-8?B?…?=»), que o ntfy decodifica.
 * @param {string} titulo
 */
function tituloParaCabecalho(titulo) {
    const texto = String(titulo);
    if (/^[\x20-\x7e]*$/.test(texto)) return texto;
    return `=?UTF-8?B?${Buffer.from(texto, 'utf8').toString('base64')}?=`;
}

/**
 * @param {any} config
 * @param {string} titulo
 * @param {string} corpo
 * @param {(mensagem: string) => void} log
 * @param {FetchMinimo} fetchImpl
 * @param {(ms: number) => Promise<unknown>} [dormir]
 * @returns {Promise<boolean>}
 */
async function enviarNtfy(config, titulo, corpo, log, fetchImpl, dormir = ms => new Promise(r => setTimeout(r, ms))) {
    if (!config?.notificacao?.ativa || !config.notificacao.ntfyTopic) return false;
    const primeira = await tentarNtfy(config, titulo, corpo, log, fetchImpl);
    if (primeira !== 'passageiro') return primeira === 'entregue';
    await dormir(ESPERA_ATE_REPETIR_MS);
    return await tentarNtfy(config, titulo, corpo, log, fetchImpl) === 'entregue';
}

/**
 * Um envio. «passageiro» (R564): um corte de rede ou um erro do servidor, que vale a pena repetir. Um tempo esgotado não se repete: pode ter chegado.
 * @param {any} config @param {string} titulo @param {string} corpo @param {(mensagem: string) => void} log @param {FetchMinimo} fetchImpl
 * @returns {Promise<'entregue' | 'recusado' | 'passageiro'>}
 */
async function tentarNtfy(config, titulo, corpo, log, fetchImpl) {
    const timeout = Number(config.notificacao.timeoutMs);
    const timeoutMs = Number.isFinite(timeout) && timeout > 0 ? timeout : 5000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const resposta = await fetchImpl(`https://ntfy.sh/${encodeURIComponent(String(config.notificacao.ntfyTopic))}`, { // C5.4f (AN-B3): um `/`, `?` ou `#` no tópico não muda o caminho
            method: 'POST',
            headers: { Title: tituloParaCabecalho(titulo) },
            body: corpo,
            signal: controller.signal
        });
        if (!resposta.ok) {
            log(`Notificação "${titulo}" falhou: HTTP ${resposta.status}.`);
            return resposta.status >= 500 ? 'passageiro' : 'recusado';
        }
        return 'entregue';
    } catch (err) {
        const timeoutAtingido = controller.signal.aborted;
        log(`Não foi possível enviar notificação "${titulo}"${timeoutAtingido ? ` (timeout de ${timeoutMs} ms)` : ''}: ${/** @type {Error} */ (err).message}`);
        return timeoutAtingido ? 'recusado' : 'passageiro';
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Envia o alerta por todos os canais ligados (ntfy e email), em paralelo e de forma
 * independente: a falha de um não afeta o outro. Devolve true se algum entregou.
 */
/**
 * @param {any} config
 * @param {string} titulo
 * @param {string} corpo
 * @param {(mensagem: string) => void} [log]
 * @param {FetchMinimo} [fetchImpl]
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {Promise<boolean>}
 */
async function enviarPush(config, titulo, corpo, log = (_mensagem) => {}, fetchImpl = globalThis.fetch, env = process.env) {
    const resultados = await Promise.all([
        enviarNtfy(config, titulo, corpo, log, fetchImpl),
        enviarEmail(config, titulo, corpo, log, fetchImpl, env)
    ]);
    return resultados.some(Boolean);
}

/**
 * @param {any} config
 * @param {string} titulo
 * @param {string} corpo
 * @param {(mensagem: string) => void} [log]
 * @param {FetchMinimo} [fetchImpl]
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {void}
 */
function enviarPushSemAguardar(config, titulo, corpo, log = (_mensagem) => {}, fetchImpl = globalThis.fetch, env = process.env) {
    void enviarPush(config, titulo, corpo, log, fetchImpl, env).catch(err => {
        log(`Falha inesperada ao enviar notificação "${titulo}": ${err.message}`);
    });
}

module.exports = { enviarPush, enviarPushSemAguardar, enviarNtfy };
