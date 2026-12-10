// A CLI trabalha sempre na raiz do projeto (C5.2b, C2): o `.env`, a proposta, o registo, o estado e a pasta dos filhos (ensaio,
// autopiloto, configurar) são relativos à pasta atual, e vinda de outra pasta a CLI criava um `.env` com a palavra-passe fora do
// projeto, que o bot não lê. Os caminhos que o dono escreve (`--estado`, `--registo`) resolvem-se primeiro pela pasta de onde correu.
import { fileURLToPath } from 'node:url';
import { basename, isAbsolute, relative, resolve, sep } from 'node:path';

export const RAIZ_DO_PROJETO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const OPCOES_COM_CAMINHO = new Set(['--estado', '--registo']);

/**
 * @param {{ argv: string[], cwd?: string, chdir?: (pasta: string) => void, raiz?: string }} pedido
 * @returns {string[]} o `argv` com os caminhos absolutos; a pasta atual passou a ser a raiz
 */
export function fixarRaizDoProjeto({ argv, cwd = process.cwd(), chdir = pasta => process.chdir(pasta), raiz = RAIZ_DO_PROJETO }) {
    const novo = [...argv];
    for (let i = 0; i < novo.length - 1; i++) {
        const valor = novo[i + 1];
        if (OPCOES_COM_CAMINHO.has(novo[i]) && typeof valor === 'string' && !valor.startsWith('--')) { novo[i + 1] = resolve(cwd, valor); i++; }
    }
    chdir(raiz);
    return novo;
}

/**
 * C5.5i-1 (AC-U11, R389): o caminho como se mostra no ecrã. Dentro da raiz fica relativo a ela; fora dela só o nome do ficheiro, «…/nome»,
 * porque um caminho absoluto (ou um `../..`) expõe a pasta pessoal numa captura de ecrã. Sem caminho devolve-o como veio.
 * @param {string | undefined} caminho
 * @param {string} [raiz]
 */
export function caminhoParaMostrar(caminho, raiz = process.cwd()) {
    if (typeof caminho !== 'string' || !caminho) return caminho;
    const r = relative(raiz, isAbsolute(caminho) ? caminho : resolve(raiz, caminho));
    if (r === '') return '.';
    return r === '..' || r.startsWith(`..${sep}`) || isAbsolute(r) ? `…/${basename(caminho)}` : r;
}
