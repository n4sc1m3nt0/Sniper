// Escrita das credenciais no `.env` (D107, D109 a D112): o primeiro comportamento perigoso da CLI.
// Muda só as linhas INFORESTUDANTE_USER e INFORESTUDANTE_PASS e deixa o resto byte a byte igual;
// escreve num temporário novo (modo 600; a máscara do sistema só retira permissões) e troca por `rename`, por isso nunca fica um `.env` a meio;
// nunca substitui um valor preenchido sem pedido explícito. Os valores não entram em nenhuma
// mensagem de erro: os erros trazem só um código fixo.
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseEnv } from 'node:util';

export class ErroDeEscrita extends Error {
    /** @param {string} codigo */
    constructor(codigo) { super(`Erro ao escrever o .env: ${codigo}`); this.codigo = codigo; }
}

const preenchida = valor => typeof valor === 'string' && valor.trim().length > 0;

function validar(valor) {
    if (!preenchida(valor) || /[\r\n\u0000]/.test(valor)) throw new ErroDeEscrita('valor-invalido');
}

/** A forma de escrever o valor que o `dotenv` do bot e o `parseEnv` do Node leem de volta igual. */
function formatar(valor) {
    if (/^[\w.@+\-/:,]+$/.test(valor)) return valor;
    if (!valor.includes("'")) return `'${valor}'`;
    if (!valor.includes('"') && !/\\[nr]/.test(valor)) return `"${valor}"`; // o dotenv expande \n entre aspas duplas
    if (!valor.includes('`')) return `\`${valor}\``;
    throw new ErroDeEscrita('valor-invalido');
}

/** @param {string} texto @param {{ utilizador: string, palavraPasse: string }} valores */
export function aplicarCredenciais(texto, { utilizador, palavraPasse }) {
    validar(utilizador); validar(palavraPasse);
    const fim = texto.includes('\r\n') ? '\r\n' : '\n';
    const novas = { INFORESTUDANTE_USER: formatar(utilizador), INFORESTUDANTE_PASS: formatar(palavraPasse) };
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

/**
 * @param {{ caminho: string, utilizador: string, palavraPasse: string, substituir?: boolean, modelo?: string, sistema?: { renameSync: typeof renameSync } }} pedido
 * @returns {{ criado: boolean }}
 */
export function escreverCredenciais({ caminho, utilizador, palavraPasse, substituir = false, modelo = '', sistema = { renameSync } }) {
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
    const novo = aplicarCredenciais(texto, { utilizador, palavraPasse });
    const temporario = join(dirname(caminho), `.env.tmp-${process.pid}-${Date.now()}`);
    try {
        writeFileSync(temporario, novo, { mode: 0o600, flag: 'wx' });
        sistema.renameSync(temporario, caminho);
    } catch (err) {
        try { unlinkSync(temporario); } catch { /* nunca chegou a existir */ }
        throw new ErroDeEscrita(CODIGOS[/** @type {any} */ (err).code] ?? 'erro-de-escrita');
    }
    return { criado };
}
