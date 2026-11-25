/**
 * C4.1: rotação do `agendador.log`. O ficheiro é um só, sempre em `append`; quando
 * passa de `maxBytes` renomeia-se para `agendador-AAAAMMDDTHHMMSSZ.log` (o `limpar`
 * apaga os rodados com mais de N dias). Nada se perde: só muda de nome.
 * Chama-se uma vez, no arranque do agendador, depois de ter o lock; nunca rebenta.
 */
const fs = require('node:fs');
const path = require('node:path');

const LIMITE_POR_OMISSAO = 5 * 1024 * 1024;

/**
 * @param {string} ficheiro caminho do agendador.log
 * @param {{ maxBytes?: number, agora?: () => number }} [opcoes]
 * @returns {string | null} o caminho do rodado, ou null se não rodou
 */
function rodarLogSeGrande(ficheiro, { maxBytes = LIMITE_POR_OMISSAO, agora = Date.now } = {}) {
    try {
        if (!fs.existsSync(ficheiro) || fs.statSync(ficheiro).size <= maxBytes) return null;
        const carimbo = new Date(agora()).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
        const pasta = path.dirname(ficheiro);
        let destino = path.join(pasta, `agendador-${carimbo}.log`);
        for (let n = 1; fs.existsSync(destino); n++) destino = path.join(pasta, `agendador-${carimbo}-${n}.log`);
        fs.renameSync(ficheiro, destino);
        return destino;
    } catch (_) {
        return null;
    }
}

module.exports = { rodarLogSeGrande, LIMITE_POR_OMISSAO };
