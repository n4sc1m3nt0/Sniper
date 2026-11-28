// Estado das credenciais para o ecrã de arranque (D106): só dois «sim ou não», nunca os valores.
// Os valores lêem-se dentro destas funções e não saem delas: nada vai para as props, para o estado
// do React, para o ecrã nem para o registo. Só lê; escrever a palavra-passe é de outra ronda (D107).
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const preenchida = valor => typeof valor === 'string' && valor.trim().length > 0;

/** @param {string} texto o conteúdo do `.env` */
export function credenciaisDoTexto(texto, env = {}) {
    const ficheiro = parseEnv(texto);
    return {
        existe: true,
        utilizador: preenchida(ficheiro.INFORESTUDANTE_USER) || preenchida(env.INFORESTUDANTE_USER),
        palavraPasse: preenchida(ficheiro.INFORESTUDANTE_PASS) || preenchida(env.INFORESTUDANTE_PASS)
    };
}

/** O bot também aceita as variáveis do ambiente, por isso contam; sem ficheiro, `existe` é falso. */
export function lerCredenciais(caminho = '.env', env = process.env) {
    let texto;
    try { texto = readFileSync(caminho, 'utf8'); } catch { texto = null; }
    if (texto === null) {
        return { existe: false, utilizador: preenchida(env.INFORESTUDANTE_USER), palavraPasse: preenchida(env.INFORESTUDANTE_PASS) };
    }
    return credenciaisDoTexto(texto, env);
}

export const credenciaisCompletas = c => Boolean(c?.utilizador && c?.palavraPasse);
