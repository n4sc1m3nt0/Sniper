'use strict';
// C3.7 / D4: alerta por email, por HTTP (API do Resend), sem dependências novas.
// A chave vem só do ambiente (`.env`), nunca do `config.json`, e nunca vai para o registo.

const URL_API = 'https://api.resend.com/emails';
const VARIAVEL_CHAVE = 'INFORESTUDANTE_EMAIL_API_KEY';

let avisouChaveEmFalta = false;
/** Só para os testes: volta a permitir o aviso de chave em falta. */
function reiniciarAvisos() { avisouChaveEmFalta = false; }

/**
 * @param {any} config
 * @param {string} titulo
 * @param {string} corpo
 * @param {(mensagem: string) => void} [log]
 * @param {import('./notificacoes').FetchMinimo} [fetchImpl]
 * @param {Record<string, string | undefined>} [env]
 * @returns {Promise<boolean>}
 */
async function enviarEmail(config, titulo, corpo, log = _mensagem => {}, fetchImpl = globalThis.fetch, env = process.env) {
    const notificacao = config?.notificacao;
    const email = notificacao?.email;
    const chave = env[VARIAVEL_CHAVE];
    if (!notificacao?.ativa || !email?.ativo || !email.para || !email.de) return false;
    if (!chave) {
        // B1: um canal ligado e sem chave não pode falhar em silêncio; avisa uma vez por execução.
        if (!avisouChaveEmFalta) {
            avisouChaveEmFalta = true;
            log(`Email ativo no config.json mas falta ${VARIAVEL_CHAVE} no .env: nenhum alerta é enviado por email.`);
        }
        return false;
    }
    const timeout = Number(notificacao.timeoutMs);
    const timeoutMs = Number.isFinite(timeout) && timeout > 0 ? timeout : 5000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const resposta = await fetchImpl(URL_API, {
            method: 'POST',
            headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: email.de, to: [email.para], subject: titulo, text: corpo }),
            signal: controller.signal
        });
        if (!resposta.ok) {
            log(`Email "${titulo}" falhou: HTTP ${resposta.status}.`);
            return false;
        }
        return true;
    } catch (err) {
        const timeoutAtingido = controller.signal.aborted;
        const mensagem = String(/** @type {Error} */ (err).message).split(chave).join('***');
        log(`Não foi possível enviar o email "${titulo}"${timeoutAtingido ? ` (timeout de ${timeoutMs} ms)` : ''}: ${mensagem}`);
        return false;
    } finally {
        clearTimeout(timer);
    }
}

module.exports = { enviarEmail, reiniciarAvisos, VARIAVEL_CHAVE };
