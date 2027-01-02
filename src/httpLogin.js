'use strict';
/**
 * O login do motor em raw HTTP (D546). Lê o formulário da página, envia-o uma vez e sabe logo se entrou.
 * Uma recusa ou um captcha param aqui, com o código de `login.js` que diz a quem chama para não insistir: repetir pode bloquear a conta.
 */
const { textoDe } = require('./datasLista');
const { loginRecusado } = require('./login');

const PAGINA = '/nonio/security/login.do';

/** @param {string} etiqueta @param {string} nome @returns {string | null} */
function atributo(etiqueta, nome) {
    const m = new RegExp(`\\s${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(etiqueta);
    return m ? textoDe(m[1] ?? m[2]) : null;
}

/**
 * O formulário que tem um campo de palavra-passe: para onde vai e os campos, pela ordem da página.
 * @param {string} html
 * @returns {{ destino: string, campos: { nome: string, tipo: string, valor: string }[] } | null}
 */
function lerFormularioDeLogin(html) {
    for (const [, abertura, dentro] of html.matchAll(/(<form\b[^>]*>)([\s\S]*?)<\/form>/gi)) {
        const campos = [...dentro.matchAll(/<input\b[^>]*>/gi)]
            .map(([e]) => ({ nome: atributo(e, 'name') ?? '', tipo: (atributo(e, 'type') ?? 'text').toLowerCase(), valor: atributo(e, 'value') ?? '' }))
            .filter(c => c.nome && ['hidden', 'text', 'password'].includes(c.tipo));
        if (campos.some(c => c.tipo === 'password')) return { destino: atributo(abertura, 'action') || PAGINA, campos };
    }
    return null;
}

/** O site está a pedir um captcha? @param {string} html */
const pedeCaptcha = html => Boolean(lerFormularioDeLogin(html)?.campos.some(c => c.nome === 'tipoCaptcha' && c.valor));

/** A mensagem de erro do site, ou `null`. @param {string} html */
function erroDaPagina(html) {
    const caixa = /<div\b[^>]*id="div_erros_preenchimento_formulario"[^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1];
    return (caixa && textoDe(caixa.replace(/<\/li>/gi, ' ')).slice(0, 200)) || null;
}

/**
 * @param {ReturnType<typeof import('./httpTransporte').criarTransporte>} transporte
 * @param {{ utilizador: string | undefined, password: string | undefined }} credenciais
 * @returns {Promise<import('./httpTransporte').Resposta>} a página a que se chega depois de entrar
 */
async function entrar(transporte, { utilizador, password }) {
    if (!utilizador || !password) throw new Error('Faltam as credenciais: põe-nas nas Configurações do sniper.');
    const pagina = await transporte.abrir(PAGINA);
    const formulario = lerFormularioDeLogin(pagina.html);
    const nomeDoUtilizador = formulario?.campos.find(c => c.tipo === 'text')?.nome;
    if (!formulario || !nomeDoUtilizador) throw new Error('a página de login não tem o formulário esperado: a palavra-passe não foi enviada');
    if (pedeCaptcha(pagina.html)) throw loginRecusado(null, true);
    const campos = formulario.campos.map(c => /** @type {[string, string]} */ ([c.nome, c.tipo === 'password' ? password : c.nome === nomeDoUtilizador ? utilizador : c.valor]));
    const resposta = await transporte.enviarFormulario(new URL(formulario.destino, pagina.url).href, campos);
    if (!lerFormularioDeLogin(resposta.html)) return resposta;
    throw loginRecusado(erroDaPagina(resposta.html)?.replaceAll(utilizador, '…') ?? null, pedeCaptcha(resposta.html));
}

module.exports = { entrar, lerFormularioDeLogin, pedeCaptcha, erroDaPagina };
