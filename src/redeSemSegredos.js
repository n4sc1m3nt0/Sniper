'use strict';
/**
 * O que o `capturar-rede` pode deixar sair para a rede e o que pode escrever em disco. Puro, sem browser.
 * - `pedidoPermitido`: só leituras e o login. Uma gravação nunca passa, venha de onde vier.
 * - `criarLimpador`: tira a palavra-passe, os valores dos cookies e o `jsessionid` de tudo o que se escreve.
 */
const { createHash } = require('node:crypto');

const TIRADO = '[tirado]';
/** Um valor mais curto do que isto (um cookie `1`) não identifica ninguém, e trocá-lo estragava a página inteira. */
const SEGREDO_MINIMO = 4;
const CABECALHOS_SECRETOS = /^(?:authorization|proxy-authorization|x-csrf-token|x-xsrf-token)$/i;

/**
 * @param {{ metodo: string, url: string, base: string }} pedido
 * @returns {boolean}
 */
function pedidoPermitido({ metodo, url, base }) {
    let u;
    try { u = new URL(url); } catch { return false; }
    const m = metodo.toUpperCase();
    const daCasa = u.origin === new URL(base).origin;
    // O login do site também vai para `method=submeter`: conhece-se pelo endereço inteiro.
    if (m === 'POST' && daCasa && u.pathname === '/nonio/security/login.do') return true;
    // Struts aceita a ação por GET: o endereço de uma gravação nunca passa, com que método for.
    if (/gravar\.do/i.test(u.pathname) || /submeter|gravar/i.test(u.searchParams.get('method') ?? '')) return false;
    if (m === 'GET' || m === 'HEAD') return true;
    return m === 'POST' && daCasa && /\/listaInscricoes\.do$/i.test(u.pathname); // o filtro «Período Letivo»
}

/** Um valor que não se mostra, mas que se pode comparar com outro. @param {string} valor */
const marca = valor => `sha256:${createHash('sha256').update(valor).digest('hex').slice(0, 12)}`;

/** O site devolve a palavra-passe dentro da página quando recusa o login: antes de guardar uma página, tira-se. @param {string} html */
const semPalavraPasse = html => html.replace(/<input\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi, campo => (/\stype\s*=\s*["']?password\b/i.test(campo)
    ? campo.replace(/(\svalue\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '$1""') : campo));

/** Só os nomes dos campos: nenhum valor de um formulário se escreve. @param {string | null} corpo */
function camposDoCorpo(corpo) {
    return corpo ? [...new URLSearchParams(corpo).keys()] : [];
}

/** @param {(string | undefined)[]} iniciais a palavra-passe e o que mais nunca se possa escrever */
function criarLimpador(iniciais = []) {
    /** @type {Set<string>} */
    const segredos = new Set();
    const juntar = (/** @type {string | undefined} */ valor) => {
        if (!valor || valor.length < SEGREDO_MINIMO) return;
        const html = valor.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        for (const forma of [valor, encodeURIComponent(valor), new URLSearchParams({ v: valor }).toString().slice(2), html, JSON.stringify(valor).slice(1, -1)]) {
            segredos.add(forma);
            segredos.add(Buffer.from(forma).toString('latin1')); // os corpos limpam-se byte a byte, e um acento são dois
        }
    };
    iniciais.forEach(juntar);

    /** @param {string} t */
    const texto = t => {
        let limpo = t;
        for (const s of [...segredos].sort((a, b) => b.length - a.length)) limpo = limpo.replaceAll(s, TIRADO);
        return limpo.replace(/(;jsessionid=)[^?#"'&\s<>]+/gi, `$1${TIRADO}`);
    };

    /** O endereço, com o `args` (que identifica a cadeira e a conta) trocado por uma marca que se pode comparar. @param {string} url */
    const endereco = url => texto(url).replace(/([?&]args=)([^&#]+)/gi, (_t, antes, valor) => antes + marca(valor));

    /** @param {{ name: string, value: string }[]} lista @returns {{ nome: string, valor: string }[]} */
    const cabecalhos = lista => lista.map(({ name, value }) => {
        const nome = name.toLowerCase();
        if (nome === 'cookie') {
            const pares = value.split(';').map(p => p.trim()).filter(Boolean);
            pares.forEach(p => juntar(p.slice(p.indexOf('=') + 1)));
            return { nome, valor: pares.map(p => `${p.slice(0, p.indexOf('='))}=${TIRADO}`).join('; ') };
        }
        if (nome === 'set-cookie') {
            const [par, ...atributos] = value.split(';');
            juntar(par.slice(par.indexOf('=') + 1).trim());
            return { nome, valor: [`${par.slice(0, par.indexOf('='))}=${TIRADO}`, ...atributos.map(a => a.trim())].join('; ') };
        }
        if (CABECALHOS_SECRETOS.test(nome)) return { nome, valor: TIRADO };
        return { nome, valor: endereco(value) };
    });

    return { juntar, texto, endereco, cabecalhos };
}

module.exports = { pedidoPermitido, camposDoCorpo, criarLimpador, semPalavraPasse, marca, TIRADO };
