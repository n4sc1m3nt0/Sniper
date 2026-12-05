// O `DRY_RUN` escrito no `.env` (C5.2a, C1): é onde o dono o escreve e de onde o agendador o lê (com o `dotenv`), mas a CLI não carrega
// o `.env` para o ambiente, por isso o modo mostrado não o via. Lê-se só esta chave, pelo `parseEnv` do Node (a mesma forma que o `dotenv`
// aceita: `export`, aspas, comentário no fim); a palavra-passe e o resto nunca saem daqui. Quem decide o que o valor quer dizer é a regra do núcleo.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

/** @param {string} texto o conteúdo do `.env` @returns {string | undefined} */
export function dryRunDoTexto(texto) {
    const valor = parseEnv(String(texto)).DRY_RUN;
    return typeof valor === 'string' ? valor : undefined;
}

/** Sem ficheiro (ou ilegível) não se sabe: `undefined`, e quem decide continua a contar as outras fontes. @param {string} [caminho] */
export function lerDryRunDoEnv(caminho = '.env') {
    try { return dryRunDoTexto(readFileSync(caminho, 'utf8')); } catch { return undefined; }
}
