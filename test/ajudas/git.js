'use strict';
// R483 (D404): os testes correm na pasta de trabalho do dono, que tem os ficheiros dele (configurações, registos, retratos, o
// `boas-vindas.vistas`), todos fora do git. Um teste sobre «o que vai para o repositório e para a release» olha para o que o git
// segue, não para a pasta: a release é o `git archive` da tag.
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..', '..');

/**
 * Os caminhos (relativos à raiz, com `/`) que o git segue em `caminho` (um ficheiro ou uma pasta).
 * @param {string} caminho
 * @returns {string[]}
 */
function seguidosPeloGit(caminho) {
    const saida = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files', '-z', '--', caminho], { cwd: RAIZ, encoding: 'utf8' });
    return saida.split('\0').filter(Boolean);
}

module.exports = { seguidosPeloGit };
