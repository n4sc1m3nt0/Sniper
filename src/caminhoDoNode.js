'use strict';
/**
 * R545 (D470): o Node com que se lançam os processos filhos. É o deste processo, a não ser que o ficheiro já não exista: o Homebrew apaga a versão
 * antiga quando atualiza, e um agendador à espera há dias ficava sem Node para lançar o `inscrever` à hora H.
 */
const fs = require('node:fs');
const path = require('node:path');

/** @param {{ atual?: string, existe?: (caminho: string) => boolean, env?: Record<string, string | undefined> }} [opcoes] @returns {string} */
function caminhoDoNode({ atual = process.execPath, existe = fs.existsSync, env = process.env } = {}) {
    if (existe(atual)) return atual;
    const nome = path.basename(atual);
    const pastas = [...(env.PATH ?? '').split(path.delimiter).filter(Boolean), '/opt/homebrew/bin', '/usr/local/bin'];
    return pastas.map(p => path.join(p, nome)).find(existe) ?? atual;
}

/**
 * O caminho a escrever onde fica guardado (o arranque automático): o atalho do Homebrew, que continua a existir depois de uma atualização, em vez da pasta da
 * versão, que é apagada. Só se o atalho for mesmo este Node.
 * @param {{ atual?: string, real?: (caminho: string) => string, atalhos?: string[] }} [opcoes] @returns {string}
 */
function caminhoEstavelDoNode({ atual = process.execPath, real = fs.realpathSync, atalhos = ['/opt/homebrew/bin/node', '/usr/local/bin/node'] } = {}) {
    try {
        const verdadeiro = real(atual);
        return atalhos.find(a => { try { return real(a) === verdadeiro; } catch (_) { return false; } }) ?? atual;
    } catch (_) { return atual; }
}

module.exports = { caminhoDoNode, caminhoEstavelDoNode };
