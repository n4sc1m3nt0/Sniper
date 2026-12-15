'use strict';

// Assinatura Ed25519 das releases, em Node puro (regra 6: português). O sha256 que já gravamos prova que o ficheiro chegou inteiro;
// a assinatura prova de quem veio — de quem tem a chave privada. A privada é um segredo do dono (nunca no repositório, §3); a pública
// embute-se no instalador. Usa só o módulo `crypto` do Node, que está garantido desde a R487 (o instalador traz um Node ≥ 22). Sem
// dependências novas e sem binários externos (D409).

const fs = require('node:fs');
const crypto = require('node:crypto');

// Gera um par de chaves Ed25519 em PEM: a pública em SPKI, a privada em PKCS#8. A privada fica com o dono; a pública vai para o instalador.
function gerarParDeChaves() {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    return { publicaPem: publicKey, privadaPem: privateKey };
}

// Assina os bytes do ficheiro com a chave privada PEM. Devolve a assinatura em base64 (o que se grava no `.sig`).
function assinarFicheiro(caminho, privadaPem) {
    return crypto.sign(null, fs.readFileSync(caminho), privadaPem).toString('base64');
}

// Verifica os bytes do ficheiro contra a assinatura base64 e a chave pública PEM. Falha fechado (D11): qualquer erro — ficheiro que não
// existe, assinatura que não é base64, chave ilegível — devolve `false`, nunca uma exceção, para quem verifica não poder confundir um
// engano com um «sim».
function verificarFicheiro(caminho, assinaturaB64, publicaPem) {
    try {
        return crypto.verify(null, fs.readFileSync(caminho), publicaPem, Buffer.from(String(assinaturaB64), 'base64'));
    } catch (_) {
        return false;
    }
}

module.exports = { gerarParDeChaves, assinarFicheiro, verificarFicheiro };
