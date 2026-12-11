// C5.5h (AC-U5, D376): «já vi as boas-vindas». Um ficheiro pequeno na raiz, a 0600, escrito pelo ajudante da C5.4a (`src/escritaPrivada.js`).
// Guarda só «sim ou não» (nunca valores do `.env`); sem ele, ou ilegível, as boas-vindas contam como por ver. O nome está em `chicla.policy.json`
// e no `.gitignore`: é do computador de quem usa a CLI e não entra numa entrega.
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';

const requerer = createRequire(import.meta.url);
const { escreverPrivado } = requerer('../../src/escritaPrivada.js');

export const NOME_DO_FICHEIRO = 'boas-vindas.vistas';

/** @param {string} [caminho] @returns {boolean} `true` só se existe um ficheiro (uma pasta com o nome não conta). */
export function boasVindasJaVistas(caminho = NOME_DO_FICHEIRO) {
    try { return statSync(caminho).isFile(); } catch { return false; }
}

/** Grava «já vi». Nunca lança: não poder escrever só faz as boas-vindas voltarem. @param {string} [caminho] @returns {boolean} */
export function marcarBoasVindasVistas(caminho = NOME_DO_FICHEIRO) {
    try { escreverPrivado(caminho, 'visto\n'); return true; } catch { return false; }
}
