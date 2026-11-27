'use strict';
// B3: os ficheiros gerados com dados pessoais (horário .ics, relatório, otimização) vão por omissão para
// `outputs/`, que a policy do Chicla e o .gitignore já protegem; na raiz entrariam numa entrega.
const fs = require('node:fs');
const path = require('node:path');

const PASTA_SAIDAS = 'outputs';

/**
 * Cria `outputs/` (se faltar) e devolve o caminho de um ficheiro lá dentro.
 * @param {string} nome
 * @param {string} [base] pasta do projeto (por omissão, a atual)
 */
function caminhoSaida(nome, base = process.cwd()) {
    const pasta = path.join(base, PASTA_SAIDAS);
    fs.mkdirSync(pasta, { recursive: true });
    return path.join(pasta, nome);
}

module.exports = { caminhoSaida, PASTA_SAIDAS };
