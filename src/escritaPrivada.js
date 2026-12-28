'use strict';
// C5.4a (AN-M1, auditoria da R369): um só ajudante para escrever ficheiros com dados pessoais ou cookies de sessão.
// Temporário 0600 criado de forma exclusiva, `fsync`, `rename` e `fsync` da pasta; um ficheiro que já existia
// (por exemplo um `auth.json` a 644 de corridas antigas) fica a 0600 porque o `rename` põe o ficheiro novo no lugar.
const fs = require('node:fs');
const path = require('node:path');

/**
 * @param {string} destino
 * @param {string | Uint8Array} texto texto, ou bytes (as capturas PNG)
 */
function escreverPrivado(destino, texto) {
    const tmp = `${destino}.${process.pid}.tmp`;
    try {
        const fd = fs.openSync(tmp, 'wx', 0o600);
        try {
            fs.writeFileSync(fd, texto);
            fs.fsyncSync(fd);
        } finally {
            fs.closeSync(fd);
        }
        fs.chmodSync(tmp, 0o600);
        fs.renameSync(tmp, destino);
    } finally {
        fs.rmSync(tmp, { force: true });
    }
    try {
        const dir = fs.openSync(path.dirname(destino), 'r');
        try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
    } catch { /* o fsync da pasta não existe em todos os sistemas; o ficheiro já está no sítio */ }
}

/**
 * Cria a pasta (e as que faltam) a 0700 e fecha uma que já existia com outro modo (755 de corridas antigas).
 * @param {string} pasta
 */
function garantirPastaPrivada(pasta) {
    fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
    fs.chmodSync(pasta, 0o700);
}

/** Ficheiros de registo já tratados nesta corrida (o `chmod` de um que existia a 644 faz-se uma vez, não a cada linha). */
const registosTratados = new Set();

/**
 * C5.4c (AN-M2): acrescenta ao registo a 0600 sem sair do caminho quente: continua a ser um `appendFileSync` por linha (a velocidade
 * é um objetivo do produto). Um registo novo nasce a 0600; um que já existia (um `agendador.log` a 644 de corridas antigas) fecha-se
 * uma só vez por ficheiro; um que foi rodado ou apagado a meio da corrida nasce outra vez a 0600.
 * @param {string} ficheiro
 * @param {string} texto
 */
function anexarPrivado(ficheiro, texto) {
    if (!registosTratados.has(ficheiro)) {
        const fd = fs.openSync(ficheiro, 'a', 0o600);
        try { fs.fchmodSync(fd, 0o600); } finally { fs.closeSync(fd); }
        registosTratados.add(ficheiro);
    }
    fs.appendFileSync(ficheiro, texto, { mode: 0o600 });
}

/**
 * Guarda a sessão do browser a 0600. Não passa `path` ao `storageState`: o Playwright escreve com a máscara do sistema (644).
 * @param {{ storageState: () => Promise<unknown> }} contexto
 * @param {string} [destino]
 */
async function guardarSessao(contexto, destino = 'auth.json') {
    const estado = await contexto.storageState();
    escreverPrivado(destino, JSON.stringify(estado, null, 2));
}

/** R564: um registo que não se pode escrever (disco cheio, pasta sem permissão) nunca pára a inscrição. @param {() => void} escrever */
function semParar(escrever) {
    try { escrever(); } catch (_) { /* perde-se o registo */ }
}

module.exports = { semParar, escreverPrivado, garantirPastaPrivada, guardarSessao, anexarPrivado };
