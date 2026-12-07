// Escrita das credenciais no `.env` (D107, D109 a D112): o primeiro comportamento perigoso da CLI.
// Muda só as linhas INFORESTUDANTE_USER e INFORESTUDANTE_PASS e deixa o resto byte a byte igual;
// escreve num temporário novo (modo 600; a máscara do sistema só retira permissões) e troca por `rename`, por isso nunca fica um `.env` a meio;
// nunca substitui um valor preenchido sem pedido explícito. Os valores não entram em nenhuma
// mensagem de erro: os erros trazem só um código fixo. A4c-1 (D322): também escreve `DRY_RUN=true` (só `true`, nunca `false`), pelo mesmo caminho.
import { readFileSync, unlinkSync } from 'node:fs';
import { escreverDuravel } from './escrita-duravel.js';
import { dirname, join } from 'node:path';
import { parseEnv } from 'node:util';

export class ErroDeEscrita extends Error {
    /**
     * `campo` e `motivo` só existem em `valor-invalido` e nunca levam o valor: são palavras de uma lista fechada (U1, F2).
     * @param {string} codigo
     * @param {{ campo?: 'utilizador' | 'palavra-passe', motivo?: 'vazio' | 'mudanca-de-linha' | 'carater-nulo' | 'sem-forma-segura' }} [detalhe]
     */
    constructor(codigo, detalhe = {}) { super(`Erro ao escrever o .env: ${codigo}`); this.codigo = codigo; this.campo = detalhe.campo; this.motivo = detalhe.motivo; }
}

const preenchida = valor => typeof valor === 'string' && valor.trim().length > 0;

/** @param {string} valor @param {'utilizador' | 'palavra-passe'} campo */
function validar(valor, campo) {
    if (!preenchida(valor)) throw new ErroDeEscrita('valor-invalido', { campo, motivo: 'vazio' });
    if (/[\r\n]/.test(valor)) throw new ErroDeEscrita('valor-invalido', { campo, motivo: 'mudanca-de-linha' });
    if (valor.includes('\u0000')) throw new ErroDeEscrita('valor-invalido', { campo, motivo: 'carater-nulo' });
}

/** A forma de escrever o valor que o `dotenv` do bot e o `parseEnv` do Node leem de volta igual. */
function formatar(valor, campo) {
    if (/^[\w.@+\-/:,]+$/.test(valor)) return valor;
    if (!valor.includes("'")) return `'${valor}'`;
    if (!valor.includes('"') && !/\\[nr]/.test(valor)) return `"${valor}"`; // o dotenv expande \n entre aspas duplas
    if (!valor.includes('`')) return `\`${valor}\``;
    throw new ErroDeEscrita('valor-invalido', { campo, motivo: 'sem-forma-segura' });
}

/** @param {string} texto @param {{ utilizador: string, palavraPasse: string }} valores */
export function aplicarCredenciais(texto, { utilizador, palavraPasse }) {
    validar(utilizador, 'utilizador'); validar(palavraPasse, 'palavra-passe');
    const fim = texto.includes('\r\n') ? '\r\n' : '\n';
    const novas = { INFORESTUDANTE_USER: formatar(utilizador, 'utilizador'), INFORESTUDANTE_PASS: formatar(palavraPasse, 'palavra-passe') };
    const vistas = new Set();
    const partes = texto.split(/(\r?\n)/); // linhas e separadores alternados: o resto do ficheiro não se toca
    for (let i = 0; i < partes.length; i += 2) {
        const chave = /^\s*(?:export\s+)?(INFORESTUDANTE_USER|INFORESTUDANTE_PASS)\s*=/.exec(partes[i])?.[1];
        if (chave) { partes[i] = `${chave}=${novas[chave]}`; vistas.add(chave); }
    }
    let novo = partes.join('');
    for (const chave of Object.keys(novas)) {
        if (vistas.has(chave)) continue;
        if (novo && !/\n$/.test(novo)) novo += fim;
        novo += `${chave}=${novas[chave]}${fim}`;
    }
    return novo;
}

const CODIGOS = { EACCES: 'sem-permissao', EPERM: 'sem-permissao', ENOSPC: 'sem-espaco', EROFS: 'sem-permissao' };

/** A escrita comum: temporário novo (600), `fsync`, `rename`; um erro apaga o temporário e sobe só com um código. */
function gravarEnv(caminho, novo, sistema) {
    const temporario = join(dirname(caminho), `.env.tmp-${process.pid}-${Date.now()}`);
    try {
        escreverDuravel({ temporario, destino: caminho, texto: novo, modo: 0o600, sistema });
    } catch (err) {
        try { unlinkSync(temporario); } catch { /* nunca chegou a existir */ }
        throw new ErroDeEscrita(CODIGOS[/** @type {any} */ (err).code] ?? 'erro-de-escrita');
    }
}

/**
 * @param {{ caminho: string, utilizador: string, palavraPasse: string, substituir?: boolean, modelo?: string, sistema?: Record<string, any> }} pedido
 * @returns {{ criado: boolean }}
 */
export function escreverCredenciais({ caminho, utilizador, palavraPasse, substituir = false, modelo = '', sistema = {} }) {
    let texto;
    let criado = false;
    try { texto = readFileSync(caminho, 'utf8'); } catch (err) {
        if (/** @type {any} */ (err).code !== 'ENOENT') throw new ErroDeEscrita(CODIGOS[/** @type {any} */ (err).code] ?? 'erro-de-leitura');
        texto = modelo; criado = true;
    }
    if (!criado) {
        const atual = parseEnv(texto);
        if ((preenchida(atual.INFORESTUDANTE_USER) || preenchida(atual.INFORESTUDANTE_PASS)) && !substituir) throw new ErroDeEscrita('ja-preenchida');
    }
    gravarEnv(caminho, aplicarCredenciais(texto, { utilizador, palavraPasse }), sistema);
    return { criado };
}

const LINHA_DO_MODO = /^\s*(?:export\s+)?DRY_RUN\s*=/;

/**
 * A4c-1 (D322): o único valor que o iA escreve no `.env` para o modo é `true` (simulação). Não recebe valor nenhum, por isso não há caminho para escrever `false`:
 * passar a gravar a sério é a A6, com «sim» próprio. Toda a linha ativa do `DRY_RUN` passa a `DRY_RUN=true` (com várias, a última ganharia no `dotenv`); uma linha
 * comentada fica como está; sem linha acrescenta-se uma. O resto do ficheiro fica byte a byte igual.
 * @param {string} texto o conteúdo do `.env`
 */
export function aplicarModoSimulacao(texto) {
    const fim = texto.includes('\r\n') ? '\r\n' : '\n';
    const partes = texto.split(/(\r?\n)/);
    let visto = false;
    for (let i = 0; i < partes.length; i += 2) {
        if (LINHA_DO_MODO.test(partes[i])) { partes[i] = 'DRY_RUN=true'; visto = true; }
    }
    let novo = partes.join('');
    if (!visto) {
        if (novo && !/\n$/.test(novo)) novo += fim;
        novo += `DRY_RUN=true${fim}`;
    }
    return novo;
}

/**
 * Escreve `DRY_RUN=true` no `.env` pelo mesmo caminho das credenciais (temporário 600, `fsync`, `rename`). Já em `true`, escrito assim, não escreve nada.
 * Sem `.env`, cria um só com essa linha. Os erros trazem só um código fixo; o ficheiro (e a palavra-passe) nunca entram numa mensagem.
 * @param {{ caminho: string, sistema?: Record<string, any> }} pedido
 * @returns {{ criado: boolean, mudou: boolean }}
 */
export function escreverModoSimulacao({ caminho, sistema = {} }) {
    let texto;
    let criado = false;
    try { texto = readFileSync(caminho, 'utf8'); } catch (err) {
        if (/** @type {any} */ (err).code !== 'ENOENT') throw new ErroDeEscrita(CODIGOS[/** @type {any} */ (err).code] ?? 'erro-de-leitura');
        texto = ''; criado = true;
    }
    const novo = aplicarModoSimulacao(texto);
    if (!criado && novo === texto) return { criado: false, mudou: false };
    gravarEnv(caminho, novo, sistema);
    return { criado, mudou: true };
}
