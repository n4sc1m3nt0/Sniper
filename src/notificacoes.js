const { enviarEmail } = require('./email');

// R91: os títulos levam «ã», «ç», «·»… e o ntfy mostrava «?» no lugar deles. Um cabeçalho HTTP só
// é fiável em ASCII; a documentação do ntfy manda codificar o resto como RFC 2047
// (`=?UTF-8?B?<base64>?=`). Cada palavra codificada tem no máximo 75 caracteres (limite da RFC),
// por isso um título comprido parte-se em várias, nunca a meio de um carácter.
const MAX_BYTES_POR_PALAVRA = 45; // 45 bytes -> 60 caracteres em base64 + 12 do invólucro = 72

/**
 * @param {string} titulo
 * @returns {string} o título pronto para o cabeçalho `Title`
 */
function codificarCabecalho(titulo) {
    const linha = String(titulo).replace(/[\r\n]+/g, ' ');
    if (/^[\x20-\x7E]*$/.test(linha) && !linha.includes('=?')) return linha;
    /** @type {string[]} */
    const palavras = [];
    let atual = '';
    let bytes = 0;
    for (const caractere of linha) {
        const n = Buffer.byteLength(caractere, 'utf8');
        if (bytes + n > MAX_BYTES_POR_PALAVRA) {
            palavras.push(atual);
            atual = '';
            bytes = 0;
        }
        atual += caractere;
        bytes += n;
    }
    if (atual) palavras.push(atual);
    return palavras.map(p => `=?UTF-8?B?${Buffer.from(p, 'utf8').toString('base64')}?=`).join(' ');
}

async function enviarNtfy(config, titulo, corpo, log, fetchImpl) {
    if (!config?.notificacao?.ativa || !config.notificacao.ntfyTopic) return false;
    const timeout = Number(config.notificacao.timeoutMs);
    const timeoutMs = Number.isFinite(timeout) && timeout > 0 ? timeout : 5000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const resposta = await fetchImpl(`https://ntfy.sh/${config.notificacao.ntfyTopic}`, {
            method: 'POST',
            headers: { Title: codificarCabecalho(titulo) },
            body: corpo,
            signal: controller.signal
        });
        if (!resposta.ok) {
            log(`Notificação "${titulo}" falhou: HTTP ${resposta.status}.`);
            return false;
        }
        return true;
    } catch (err) {
        const timeoutAtingido = controller.signal.aborted;
        log(`Não consegui enviar notificação "${titulo}"${timeoutAtingido ? ` (timeout de ${timeoutMs} ms)` : ''}: ${/** @type {Error} */ (err).message}`);
        return false;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Envia o alerta por todos os canais ligados (ntfy e email), em paralelo e de forma
 * independente: a falha de um não afeta o outro. Devolve true se algum entregou.
 */
async function enviarPush(config, titulo, corpo, log = (_mensagem) => {}, fetchImpl = globalThis.fetch, env = process.env) {
    const resultados = await Promise.all([
        enviarNtfy(config, titulo, corpo, log, fetchImpl),
        enviarEmail(config, titulo, corpo, log, fetchImpl, env)
    ]);
    return resultados.some(Boolean);
}

function enviarPushSemAguardar(config, titulo, corpo, log = (_mensagem) => {}, fetchImpl = globalThis.fetch, env = process.env) {
    void enviarPush(config, titulo, corpo, log, fetchImpl, env).catch(err => {
        log(`Falha inesperada ao enviar notificação "${titulo}": ${err.message}`);
    });
}

module.exports = { enviarPush, enviarPushSemAguardar, enviarNtfy, codificarCabecalho };
