'use strict';
// S3 (C3.9): como lançar processos de forma portável. No Windows o `npm` e o `npx` são ficheiros `.cmd`, que um
// `spawn` sem shell não consegue lançar.

const COMANDOS_CMD = new Set(['npm', 'npx']);

/**
 * Opções extra para `spawn`: só o `npm` e o `npx` no Windows levam shell. Os argumentos que se lhes passam são
 * constantes do projeto, nunca texto de fora. Noutros sistemas, e para qualquer outro comando, nada muda.
 * @param {string} comando
 * @param {string} [plataforma] o valor de `process.platform`
 * @returns {{ shell?: boolean }}
 */
function opcoesDeLancamento(comando, plataforma = process.platform) {
    return plataforma === 'win32' && COMANDOS_CMD.has(comando) ? { shell: true } : {};
}

module.exports = { opcoesDeLancamento };
