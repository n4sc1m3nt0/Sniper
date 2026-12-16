'use strict';

// R491 (D409): uma release falsa com a forma do bucket R2, para os testes do `instalar.sh`. Numa pasta plana servida por `file://`
// ficam o `latest.json`, o zip, o `.sha256` e o `.sig`, este assinado com uma chave Ed25519 de teste. O teste passa a chave pública
// ao instalador em SNIPER_CHAVE_PUBLICA. Sem rede.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { gerarParDeChaves, assinarFicheiro } = require('../../scripts/assinatura.js');

const PAR = gerarParDeChaves();

/**
 * @param {{ versao: string, conteudo: (pasta: string) => void, prefixo?: string,
 *   shaErrado?: boolean, semSig?: boolean, sigDeOutraChave?: boolean, zipTrocado?: boolean }} p
 * @returns {{ base: string, zip: string, nome: string, chavePublica: string }}
 */
function releaseR2({ versao, conteudo, prefixo = 'sniper-r491', shaErrado = false, semSig = false, sigDeOutraChave = false, zipTrocado = false }) {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), `${prefixo}-r2-`));
    const obra = fs.mkdtempSync(path.join(os.tmpdir(), `${prefixo}-obra-`));
    conteudo(obra);
    const nome = `sniper-v${versao}.zip`;
    const zip = path.join(base, nome);
    const r = spawnSync('zip', ['-q', '-r', zip, '.'], { cwd: obra });
    if (r.status !== 0) throw new Error('zip falhou');
    const hash = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
    if (!semSig) {
        const chave = sigDeOutraChave ? gerarParDeChaves().privadaPem : PAR.privadaPem;
        fs.writeFileSync(`${zip}.sig`, `${assinarFicheiro(zip, chave)}\n`);
    }
    if (zipTrocado) { // o zip muda depois de assinado, e o .sha256 acompanha-o: só a assinatura o apanha
        fs.appendFileSync(zip, Buffer.from('lixo'));
    }
    const hashFinal = zipTrocado ? crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex') : hash;
    fs.writeFileSync(`${zip}.sha256`, `${shaErrado ? '0'.repeat(64) : hashFinal}  ${nome}\n`);
    const latest = { versao, ficheiro: nome, sha256: hashFinal, tamanho: fs.statSync(zip).size };
    if (!semSig) latest.assinatura = `${nome}.sig`;
    fs.writeFileSync(path.join(base, 'latest.json'), `${JSON.stringify(latest, null, 2)}\n`);
    return { base, zip, nome, chavePublica: PAR.publicaPem };
}

/**
 * Um `node` falso que finge a versão em `-v` e passa tudo o resto ao Node verdadeiro: o instalador usa-o para verificar a assinatura.
 * @param {string} versao
 */
function scriptNodeFalso(versao) {
    return `#!/bin/sh\nif [ "$1" = "-v" ]; then echo ${versao}; exit 0; fi\nexec "${process.execPath}" "$@"\n`;
}

/** As variáveis que apontam o instalador para a release falsa. @param {{ base: string, chavePublica: string }} rel */
function ambienteR2(rel) {
    return { SNIPER_BASE_URL: `file://${rel.base}`, SNIPER_CHAVE_PUBLICA: rel.chavePublica };
}

module.exports = { releaseR2, scriptNodeFalso, ambienteR2 };
