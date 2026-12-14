// Relógio do servidor pelo cabeçalho HTTP Date.
// B4 (decisão 3 da R440): o Date só tem resolução de 1 s, por isso uma amostra só diz que o desvio está
// num intervalo de ~1 s. Fazemos várias amostras HEAD seguidas até apanhar a mudança de segundo do
// cabeçalho: cada amostra limita o desvio a [Date − fim, Date + 1000 − início], e a interseção dos
// intervalos fica com a largura de ~um RTT. O desvio é o meio do intervalo; a incerteza é metade dele.

const ORCAMENTO_AMOSTRAS_MS = 1500;
const PAUSA_ENTRE_AMOSTRAS_MS = 20;

/**
 * @param {string} url
 * @param {{ fetchImpl: typeof fetch, timeoutMs: number, agora: () => number }} opcoes
 * @returns {Promise<{ inicio: number, fim: number, servidorMs: number }>}
 */
async function amostrar(url, { fetchImpl, timeoutMs, agora }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const inicio = agora();
    try {
        const resposta = await fetchImpl(url, { method: 'HEAD', cache: 'no-store', signal: controller.signal });
        const fim = agora();
        const cabecalho = resposta.headers?.get?.('date');
        return { inicio, fim, servidorMs: cabecalho ? Date.parse(cabecalho) : NaN };
    } catch (err) {
        throw new Error(controller.signal.aborted ? `timeout após ${timeoutMs} ms` : /** @type {Error} */ (err).message);
    } finally {
        clearTimeout(timer);
    }
}

/**
 * @param {string} url
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number, agora?: () => number, orcamentoMs?: number, pausaMs?: number, esperar?: (ms: number) => Promise<void> }} [opcoes]
 */
async function sincronizarRelogioServidor(url, {
    fetchImpl = globalThis.fetch, timeoutMs = 4000, agora = Date.now,
    orcamentoMs = ORCAMENTO_AMOSTRAS_MS, pausaMs = PAUSA_ENTRE_AMOSTRAS_MS,
    esperar = ms => new Promise(resolve => setTimeout(resolve, ms))
} = {}) {
    let primeira;
    try {
        primeira = await amostrar(url, { fetchImpl, timeoutMs, agora });
    } catch (err) {
        return { sincronizado: false, offsetMs: 0, motivo: /** @type {Error} */ (err).message };
    }
    if (!Number.isFinite(primeira.servidorMs)) return { sincronizado: false, offsetMs: 0, motivo: 'resposta sem cabeçalho Date válido' };

    let minimo = primeira.servidorMs - primeira.fim;
    let maximo = primeira.servidorMs + 1000 - primeira.inicio;
    let amostras = 1;
    while (agora() - primeira.inicio < orcamentoMs) {
        await esperar(pausaMs);
        let seguinte;
        try {
            seguinte = await amostrar(url, { fetchImpl, timeoutMs, agora });
        } catch {
            break;
        }
        if (!Number.isFinite(seguinte.servidorMs)) break;
        const novoMinimo = Math.max(minimo, seguinte.servidorMs - seguinte.fim);
        const novoMaximo = Math.min(maximo, seguinte.servidorMs + 1000 - seguinte.inicio);
        if (novoMinimo > novoMaximo) continue; // amostra incoerente (outro servidor, relógio a saltar): ignora-se
        amostras++;
        minimo = novoMinimo;
        maximo = novoMaximo;
        if (seguinte.servidorMs !== primeira.servidorMs) break; // apanhou a mudança de segundo
    }
    const offsetMs = Math.round((minimo + maximo) / 2);
    return {
        sincronizado: true, offsetMs, incertezaMs: Math.ceil((maximo - minimo) / 2), amostras,
        servidorEm: new Date(primeira.servidorMs).toISOString()
    };
}

module.exports = { sincronizarRelogioServidor, ORCAMENTO_AMOSTRAS_MS, PAUSA_ENTRE_AMOSTRAS_MS };
