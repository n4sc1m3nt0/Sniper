'use strict';
// S3 (C3.9): como lançar processos de forma portável. No Windows o `npm` e o `npx` são ficheiros `.cmd`, que um
// `spawn` sem shell não consegue lançar; e `node_modules/.bin/chicla` também é um `.cmd` (ou um script de shell).
const fs = require('node:fs');
const path = require('node:path');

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

/**
 * O `chicla` corre-se pelo `node` e pelo ficheiro de entrada que o `package.json` dele declara, em qualquer sistema.
 * @param {string} raiz a pasta do projeto (a que tem `node_modules/`)
 * @returns {{ comando: string, args: string[] }}
 */
function comandoChicla(raiz) {
    const pasta = path.join(raiz, 'node_modules', 'chicla');
    const pacote = JSON.parse(fs.readFileSync(path.join(pasta, 'package.json'), 'utf8'));
    const entrada = typeof pacote.bin === 'string' ? pacote.bin : pacote.bin && pacote.bin.chicla;
    if (!entrada) throw new Error('O package.json do chicla não declara o ficheiro de entrada (bin.chicla).');
    return { comando: process.execPath, args: [path.join(pasta, entrada)] };
}

module.exports = { opcoesDeLancamento, comandoChicla };
