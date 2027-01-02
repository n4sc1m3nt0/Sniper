'use strict';
/**
 * O transporte do motor em raw HTTP (D546): uma ligação, um pedido de cada vez, cookies, gzip e o ritmo de sempre (`ritmo.js`). Sem dependências.
 * - O InforEstudante fecha uma ligação parada ao fim de 3 s: `manterViva` usa-a antes disso, para o pedido da hora H não pagar outra.
 * - Um GET que apanhe a ligação a fechar repete-se uma vez, numa nova. Um POST nunca: não se sabe se chegou (regra 4, «incerto não é falhado»).
 * - Por agora só lê e faz login: uma gravação é recusada aqui (`pedidoPermitido`).
 */
const http = require('node:http');
const https = require('node:https');
const zlib = require('node:zlib');
const { performance } = require('node:perf_hooks');
const { destinoDeConfianca } = require('./login');
const { servidorNaoAtende } = require('./estadoHttp');
const { pedidoPermitido } = require('./redeSemSegredos');

const PRAZO_MS = 20_000, CORPO_MAXIMO = 5_000_000, SALTOS_MAXIMOS = 5;
const VIVA_MS = 1500;
/** Um ficheiro pequeno e sem sessão: serve só para usar a ligação. */
const CAMINHO_VIVA = '/nonio/images/progressIndicator.svg';
const SESSAO_PERDIDA = 'SESSAO_PERDIDA';

/** @typedef {{ status: number, url: string, caminho: string, html: string, cabecalhos: import('node:http').IncomingHttpHeaders, ms: number, ligacaoNova: boolean }} Resposta */

function criarCookies() {
    /** @type {Map<string, { nome: string, valor: string, path: string }>} */
    const guardados = new Map();
    return {
        /** @param {string[]} linhas os `Set-Cookie` @param {string} caminho o do pedido */
        juntar(linhas, caminho) {
            for (const linha of linhas) {
                const [par, ...resto] = linha.split(';');
                const igual = par.indexOf('=');
                if (igual < 1) continue;
                const atributos = new Map(resto.map(a => { const [n, ...v] = a.trim().split('='); return [n.toLowerCase(), v.join('=')]; }));
                const nome = par.slice(0, igual).trim(), valor = par.slice(igual + 1).trim();
                const pedido = atributos.get('path');
                const path = pedido?.startsWith('/') ? pedido : caminho.slice(0, caminho.lastIndexOf('/')) || '/';
                const idade = atributos.get('max-age'), fim = Date.parse(atributos.get('expires') ?? '');
                const acabou = idade !== undefined && /^-?\d+$/.test(idade) ? Number(idade) <= 0 : fim <= Date.now();
                if (acabou) guardados.delete(`${nome} ${path}`); else guardados.set(`${nome} ${path}`, { nome, valor, path });
            }
        },
        /** @param {string} caminho @returns {string} */
        para(caminho) {
            return [...guardados.values()]
                .filter(c => caminho === c.path || caminho.startsWith(c.path.endsWith('/') ? c.path : `${c.path}/`))
                .sort((a, b) => b.path.length - a.path.length).map(c => `${c.nome}=${c.valor}`).join('; ');
        }
    };
}

/** @param {import('node:http').IncomingMessage} r @returns {Promise<Buffer>} */
function lerCorpo(r) {
    return new Promise((resolve, reject) => {
        const tipo = r.headers['content-encoding'];
        const fonte = tipo === 'gzip' ? r.pipe(zlib.createGunzip()) : r;
        /** @type {Buffer[]} */ const partes = [];
        let total = 0;
        r.on('error', reject);
        r.on('aborted', () => reject(new Error('a resposta do site foi cortada a meio')));
        fonte.on('error', reject);
        fonte.on('data', d => {
            total += d.length;
            if (total > CORPO_MAXIMO) { r.destroy(); reject(new Error('a resposta do site é maior do que o esperado')); } else partes.push(d);
        });
        fonte.on('end', () => resolve(Buffer.concat(partes)));
    });
}

/** @param {{ base: string, ritmo?: ReturnType<typeof import('./ritmo').criarRitmo>, prazoMs?: number }} opcoes */
function criarTransporte({ base, ritmo, prazoMs = PRAZO_MS }) {
    if (!destinoDeConfianca(base)) throw new Error('O endereço não é o site da universidade nem um simulador nesta máquina.');
    const casa = new URL(base);
    // R547: num teste nunca se fala com o site verdadeiro.
    if (process.env.NODE_TEST_CONTEXT && casa.protocol === 'https:') throw new Error('Isto é um teste: o motor só pode falar com o simulador.');
    const modulo = casa.protocol === 'https:' ? https : http;
    const agente = new modulo.Agent({ keepAlive: true, maxSockets: 1 });
    const cookies = criarCookies();
    /** @type {Promise<unknown>} */ let fila = Promise.resolve();
    let ocupado = 0, usadaEm = -Infinity, ligacoes = 0;

    /** @param {string} metodo @param {URL} url @param {string | null} corpo @returns {Promise<Resposta>} */
    const enviar = (metodo, url, corpo) => new Promise((resolve, reject) => {
        const inicio = performance.now();
        const biscoitos = cookies.para(url.pathname);
        let ligacaoNova = false;
        const pedido = modulo.request(url, {
            method: metodo, agent: agente,
            headers: {
                Accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'Accept-Encoding': 'gzip', 'Accept-Language': 'pt-PT,pt;q=0.9',
                ...(biscoitos ? { Cookie: biscoitos } : {}),
                ...(corpo === null ? {} : { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(corpo), Origin: casa.origin })
            }
        });
        const relogio = setTimeout(() => pedido.destroy(new Error(`o site não respondeu em ${Math.round(prazoMs / 1000)} s`)), prazoMs);
        const falhar = (/** @type {any} */ erro) => { clearTimeout(relogio); reject(Object.assign(erro, { ligacaoReutilizada: pedido.reusedSocket })); };
        pedido.on('socket', s => { if (s.connecting) { ligacaoNova = true; ligacoes++; } });
        pedido.on('error', falhar);
        pedido.on('response', r => {
            cookies.juntar(r.headers['set-cookie'] ?? [], url.pathname);
            lerCorpo(r).then(bytes => {
                clearTimeout(relogio);
                usadaEm = performance.now();
                resolve({ status: r.statusCode ?? 0, url: url.href, caminho: url.pathname, html: bytes.toString('utf8'), cabecalhos: r.headers, ms: Math.round(performance.now() - inicio), ligacaoNova });
            }, erro => falhar(Object.assign(erro, { comResposta: true })));
        });
        pedido.end(corpo ?? undefined);
    });

    /** @param {string} metodo @param {URL} url @param {string | null} corpo */
    const enviarComReserva = async (metodo, url, corpo) => {
        try { return await enviar(metodo, url, corpo); } catch (erro) {
            const e = /** @type {any} */ (erro);
            if (metodo === 'POST' || !e.ligacaoReutilizada || e.comResposta || !['ECONNRESET', 'EPIPE'].includes(e.code)) throw erro;
            return enviar(metodo, url, corpo);
        }
    };

    /** O pedido e os redirecionamentos, sempre dentro do site. @param {string} metodo @param {string} destino @param {[string, string][] | null} campos @returns {Promise<Resposta>} */
    const navegar = async (metodo, destino, campos) => {
        let url = new URL(destino, casa), m = metodo;
        let corpo = campos ? new URLSearchParams(campos).toString() : null;
        for (let salto = 0; salto <= SALTOS_MAXIMOS; salto++) {
            if (url.host === casa.host) url.protocol = casa.protocol; // nunca se desce de https para http
            url.hash = '';
            if (url.origin !== casa.origin) throw new Error('o site mandou para outro endereço: não se seguiu');
            if (!pedidoPermitido({ metodo: m, url: url.href, base })) throw new Error('o motor novo ainda não grava: o pedido não saiu');
            await ritmo?.consultar();
            const r = await enviarComReserva(m, url, corpo);
            ritmo?.respondeu({ status: r.status, cabecalhos: /** @type {any} */ (r.cabecalhos), caminho: url.pathname, demorouMs: r.ms });
            if (servidorNaoAtende(r.status)) throw new Error(`servidor indisponível (HTTP ${r.status}) em ${url.pathname}`);
            const para = r.cabecalhos.location;
            if (r.status < 300 || r.status >= 400 || !para) return r;
            if (m === 'POST' && r.status >= 307) throw new Error(`o site pediu para repetir um envio (HTTP ${r.status}): não se repetiu`);
            url = new URL(para, url);
            m = 'GET';
            corpo = null;
        }
        throw new Error('demasiados redirecionamentos seguidos');
    };

    /** Um de cada vez, pela ordem em que se pedem: o site tem uma sessão e um estado por conta. @template T @param {() => Promise<T>} fazer @returns {Promise<T>} */
    const naFila = fazer => {
        ocupado++;
        const vez = fila.then(fazer).finally(() => { ocupado--; });
        fila = vez.catch(() => {});
        return vez;
    };

    return {
        /** @param {string} destino um endereço, ou um caminho do site */
        abrir: destino => naFila(() => navegar('GET', destino, null)),
        /** @param {string} destino @param {[string, string][]} campos */
        enviarFormulario: (destino, campos) => naFila(() => navegar('POST', destino, campos)),
        /** Mantém a ligação aberta enquanto não há pedidos. Devolve como parar. Uma falha aqui não interessa: o pedido seguinte abre outra. */
        manterViva() {
            const relogio = setInterval(() => {
                if (ocupado || performance.now() - usadaEm < VIVA_MS - 100 || (ritmo?.faltaMs() ?? 0) > 0) return;
                naFila(() => enviar('GET', new URL(CAMINHO_VIVA, casa), null)).catch(() => {});
            }, VIVA_MS / 3);
            return () => clearInterval(relogio);
        },
        /** Quantas ligações se abriram até agora. */
        ligacoes: () => ligacoes,
        fechar: () => agente.destroy()
    };
}

/** A página pedida veio trocada pela do login? @param {Resposta} r */
const sessaoPerdida = r => /\/(?:login|logout)\.do$/i.test(r.caminho) || /<input\b[^>]*\btype="password"/i.test(r.html);

/** @param {Resposta} r @returns {Resposta} */
function exigirSessao(r) {
    if (sessaoPerdida(r)) throw Object.assign(new Error('a sessão terminou: é preciso voltar a entrar'), { code: SESSAO_PERDIDA });
    return r;
}

module.exports = { criarTransporte, criarCookies, sessaoPerdida, exigirSessao, SESSAO_PERDIDA };
