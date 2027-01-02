'use strict';
/**
 * R551 (D479): o ritmo dos pedidos adapta-se ao servidor. Não há limite fixo (D216): enquanto ele responde bem, não se espera por nada.
 * - Se ele disser quanto tempo esperar (`Retry-After`), espera-se esse tempo, em tudo.
 * - Um 429 (demasiados pedidos) sem prazo trava as consultas cada vez mais, e deixa-as espaçadas até passar tempo sem outro.
 * - Um 503 sem prazo, ou respostas muito mais lentas do que o costume dessa página, só alargam a pausa entre voltas; a primeira resposta boa acaba com ela.
 * O «Gravar» só espera pelo que o servidor pediu: o que é escolha nossa atrasa as consultas, nunca a gravação.
 */
const { performance } = require('node:perf_hooks');

/** Dentro de um passo espera-se no máximo isto: um passo calado muito tempo dá-se por preso. O resto espera-o quem conduz as voltas. */
const ESPERA_NO_PASSO_MS = 5000;
const TRAVAO_429_MS = 500, TRAVAO_429_MAXIMO_MS = 8000;
const ESPACO_MS = 250, ESPACO_MAXIMO_MS = 2000, ESPACO_ALIVIA_MS = 15_000;
const PAUSA_MS = 200, PAUSA_503_MAXIMA_MS = 2000, PAUSA_LENTO_MAXIMA_MS = 500;
/** Lenta: três vezes o costume dessa página, e pelo menos meio segundo a mais. */
const LENTA_VEZES = 3, LENTA_MAIS_MS = 500, AMOSTRAS = 20, AMOSTRAS_MINIMAS = 5;
/** O servidor (ou o que está à frente dele) sem mãos a medir. */
const SOBRECARGA = new Set([502, 503, 504]);
const PAUSA_PEDIDA = 'PAUSA_PEDIDA';

/** @type {WeakMap<object, ReturnType<typeof criarRitmo>>} */
const RITMO_DA_PAGINA = new WeakMap();

/**
 * O tempo que o servidor pede, em ms, ou `null`. Uma data conta-se a partir da hora do próprio servidor (`Date`), que o relógio daqui pode estar errado.
 * @param {Record<string, string>} cabecalhos @returns {number | null}
 */
function lerRetryAfter(cabecalhos) {
    const valor = String(cabecalhos['retry-after'] ?? '').trim();
    if (/^\d+$/.test(valor)) return Number(valor) * 1000;
    if (!/^[a-z]{3}, /i.test(valor)) return null;
    const ate = Date.parse(valor) - (Date.parse(cabecalhos.date ?? '') || Date.now());
    return Number.isFinite(ate) ? Math.max(0, ate) : null;
}

/** @param {number} ms */
const emSegundos = ms => `${Math.max(1, Math.ceil(ms / 1000))} s`;

/** @param {{ baseUrl: string, monotono?: () => number, dormir?: (ms: number) => Promise<unknown>, log?: (mensagem: string) => void }} opcoes */
function criarRitmo({ baseUrl, monotono = () => performance.now(), dormir = ms => new Promise(r => setTimeout(r, ms)), log = () => {} }) {
    const casa = new URL(baseUrl).host;
    let pedidoAteMs = 0; // o que o servidor pediu
    let travadoAteMs = 0; // o que se escolheu esperar depois de um 429 sem prazo
    let espacoMs = 0;
    let espacoDesdeMs = 0;
    let ultimaConsultaMs = -Infinity;
    let recusas = 0;
    let seguidos429 = 0;
    let lentas = 0;
    /** @type {Map<string, number[]>} */
    const tempos = new Map();
    /** @type {WeakMap<object, number>} */
    const inicios = new WeakMap();

    /** @param {string} caminho @param {number} ms */
    const foiLenta = (caminho, ms) => {
        const antes = tempos.get(caminho) ?? [];
        const costume = antes.length >= AMOSTRAS_MINIMAS ? [...antes].sort((a, b) => a - b)[Math.floor(antes.length / 2)] : Infinity;
        tempos.set(caminho, [...antes, ms].slice(-AMOSTRAS));
        return ms > costume * LENTA_VEZES && ms > costume + LENTA_MAIS_MS;
    };

    /** @param {{ status: number, prazoMs: number | null, caminho: string, demorouMs: number | null, pagina: boolean }} r */
    const observar = ({ status, prazoMs, caminho, demorouMs, pagina }) => {
        const agora = monotono();
        if (status === 429 || (pagina && SOBRECARGA.has(status))) {
            const mesmaRajada = faltaMs() > 0; // uma página traz dezenas de ficheiros: recusados todos, é uma recusa só
            if (prazoMs !== null) pedidoAteMs = Math.max(pedidoAteMs, agora + prazoMs);
            if (status === 429) {
                if (mesmaRajada) return;
                espacoMs = Math.min(ESPACO_MAXIMO_MS, espacoMs ? espacoMs * 2 : ESPACO_MS);
                espacoDesdeMs = agora;
                if (prazoMs === null) travadoAteMs = agora + Math.min(TRAVAO_429_MAXIMO_MS, TRAVAO_429_MS * 2 ** Math.min(seguidos429, 10));
                seguidos429++;
                log(`  O site recebeu demasiados pedidos (HTTP 429): ritmo mais lento durante ${emSegundos(faltaMs())}.`);
            } else {
                recusas++;
                if (prazoMs) log(`  O site está sobrecarregado (HTTP ${status}) e pede para esperar ${emSegundos(prazoMs)}.`);
            }
            return;
        }
        if (!pagina || status >= 400) return;
        recusas = seguidos429 = 0;
        if (espacoMs && agora - espacoDesdeMs >= ESPACO_ALIVIA_MS) {
            espacoMs = espacoMs / 2 >= ESPACO_MS / 2 ? espacoMs / 2 : 0;
            espacoDesdeMs = agora;
        }
        if (status < 300 && demorouMs !== null) lentas = foiLenta(caminho, demorouMs) ? lentas + 1 : 0;
    };

    /** O que falta para se poder consultar outra vez. */
    const faltaMs = () => Math.max(0, Math.max(pedidoAteMs, travadoAteMs) - monotono());

    /** @param {number} ms */
    const esperarNoPasso = async ms => {
        if (ms <= 0) return;
        if (ms > ESPERA_NO_PASSO_MS) throw Object.assign(new Error(`o site pediu uma pausa; faltam ${emSegundos(ms)}`), { code: PAUSA_PEDIDA });
        await dormir(ms);
    };

    const ritmo = {
        faltaMs,
        /** A pausa a juntar entre duas voltas; zero com o servidor bem. */
        pausaMs: () => {
            if (recusas) return Math.min(PAUSA_503_MAXIMA_MS, PAUSA_MS * 2 ** Math.min(recusas - 1, 10));
            return lentas ? Math.min(PAUSA_LENTO_MAXIMA_MS, PAUSA_MS * 2 ** Math.min(lentas - 1, 10)) : 0;
        },
        consultar: async () => {
            await esperarNoPasso(Math.max(faltaMs(), espacoMs ? ultimaConsultaMs + espacoMs - monotono() : 0));
            ultimaConsultaMs = monotono();
        },
        gravar: () => esperarNoPasso(pedidoAteMs - monotono()),
        /** Uma resposta do motor em raw HTTP, que não tem página. @param {{ status: number, cabecalhos: Record<string, string>, caminho: string, demorouMs: number }} r */
        respondeu: ({ status, cabecalhos, caminho, demorouMs }) => observar({ status, prazoMs: lerRetryAfter(cabecalhos), caminho, demorouMs, pagina: true }),
        /** Passa a ouvir as respostas desta página. A que se abra no lugar dela continua com o mesmo ritmo. @param {any} page */
        ligar(page) {
            RITMO_DA_PAGINA.set(page, ritmo);
            page.on('request', (/** @type {any} */ pedido) => { inicios.set(pedido, monotono()); });
            page.on('response', (/** @type {any} */ resposta) => {
                try {
                    const pedido = resposta.request();
                    const url = new URL(pedido.url());
                    if (url.host !== casa) return;
                    const inicio = inicios.get(pedido);
                    observar({
                        status: resposta.status(), prazoMs: lerRetryAfter(resposta.headers()), caminho: url.pathname,
                        demorouMs: inicio === undefined ? null : monotono() - inicio, pagina: ['document', 'xhr', 'fetch'].includes(pedido.resourceType())
                    });
                } catch (_) { /* a página fechou-se a meio */ }
            });
        }
    };
    return ritmo;
}

/** Antes de pedir uma página ao site. Sem ritmo ligado a esta página, não espera. @param {any} page */
const vezDeConsultar = async page => { await RITMO_DA_PAGINA.get(page)?.consultar(); };
/** Antes do «Gravar»: só o que o servidor pediu. @param {any} page */
const vezDeGravar = async page => { if (page) await RITMO_DA_PAGINA.get(page)?.gravar(); };
/** @param {unknown} erro */
const foiPausaPedida = erro => /** @type {any} */ (erro)?.code === PAUSA_PEDIDA;

module.exports = { criarRitmo, lerRetryAfter, vezDeConsultar, vezDeGravar, foiPausaPedida, ESPERA_NO_PASSO_MS };
