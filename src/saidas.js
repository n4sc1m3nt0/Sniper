'use strict';
// B3: os ficheiros gerados com dados pessoais (horário .ics, relatório, otimização) vão por omissão para
// `outputs/`, que o .gitignore já protege; na raiz entrariam numa entrega.
const fs = require('node:fs');
const path = require('node:path');
const { garantirPastaPrivada } = require('./escritaPrivada');

const PASTA_SAIDAS = 'outputs';

/**
 * Cria `outputs/` (se faltar) e devolve o caminho de um ficheiro lá dentro.
 * @param {string} nome
 * @param {string} [base] pasta do projeto (por omissão, a atual)
 */
function caminhoSaida(nome, base = process.cwd()) {
    const pasta = path.join(base, PASTA_SAIDAS);
    garantirPastaPrivada(pasta); // R543: o horário e os relatórios são só do dono
    return path.join(pasta, nome);
}

/**
 * Ficheiros cujo nome cumpre `padrao`, em `outputs/` e na raiz (onde as versões antigas os escreviam).
 * Devolve caminhos absolutos; `outputs/` primeiro. Ignora ligações simbólicas e pastas.
 * @param {string} base
 * @param {RegExp} padrao
 * @returns {string[]}
 */
function ficheirosDeSaida(base, padrao) {
    const encontrados = [];
    for (const pasta of [path.join(base, PASTA_SAIDAS), base]) {
        if (!fs.existsSync(pasta)) continue;
        for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
            if (item.isFile() && padrao.test(item.name)) encontrados.push(path.join(pasta, item.name));
        }
    }
    return encontrados;
}

module.exports = { caminhoSaida, ficheirosDeSaida, PASTA_SAIDAS };
