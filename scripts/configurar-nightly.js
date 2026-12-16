'use strict';
// R515 (D424): prepara (ou renova) as chaves das nightlies, no Mac do dono. Uma vez, ou quando se quer trocar de chaves:
// 1. gera um par Ed25519 só para as nightlies e escreve a pública no instalar.sh (CHAVE_NIGHTLY);
// 2. a privada vai direta para o segredo SNIPER_CHAVE_NIGHTLY do GitHub, pelo stdin do `gh secret set`: nunca toca no disco nem na saída;
// 3. gera a chave de publicação: vai para o segredo SNIPER_PUBLICAR_NIGHTLY do GitHub e o Worker recebe só o sha256 dela
//    (`wrangler secret put NIGHTLY_PUBLICAR_SHA256`).
// Depois: commit e push do instalar.sh (as nightlies seguintes já levam a chave nova). Quem já tem uma nightly com a chave antiga
// reinstala com o comando do email, porque a chave antiga deixa de conferir.
// A chave das releases (~/sniper-release.key) não entra aqui.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { gerarParDeChaves } = require('./assinatura.js');

/** @typedef {(cmd: string, args: string[], op?: { cwd?: string, input?: string }) => { status: number | null, stderr: string }} Correr */

/** @type {Correr} */
function correrDeVerdade(cmd, args, op = {}) {
    const r = spawnSync(cmd, args, { cwd: op.cwd, input: op.input, encoding: 'utf8', stdio: ['pipe', 'ignore', 'pipe'] });
    return { status: r.error ? null : r.status, stderr: r.stderr || (r.error ? r.error.message : '') };
}

/** @param {string} texto @param {string} publica */
function comChaveNightly(texto, publica) {
    const linha = /^CHAVE_NIGHTLY='-----BEGIN PUBLIC KEY-----\n[\s\S]*?\n-----END PUBLIC KEY-----'$/m;
    if (!linha.test(texto)) throw new Error('Não encontrei a CHAVE_NIGHTLY no instalar.sh.');
    return texto.replace(linha, `CHAVE_NIGHTLY='${publica.trim()}'`);
}

/** @param {{ raiz?: string, correr?: Correr, log?: (t: string) => void }} [p] */
function configurarNightly({ raiz = path.join(__dirname, '..'), correr = correrDeVerdade, log = console.log } = {}) {
    const instalador = path.join(raiz, 'instalar.sh');
    const par = gerarParDeChaves();
    const novo = comChaveNightly(fs.readFileSync(instalador, 'utf8'), par.publicaPem);
    const publicar = crypto.randomBytes(32).toString('base64url');
    const sha = crypto.createHash('sha256').update(publicar).digest('hex');
    const passos = [
        { o: 'o segredo SNIPER_CHAVE_NIGHTLY no GitHub', cmd: 'gh', args: ['secret', 'set', 'SNIPER_CHAVE_NIGHTLY'], input: par.privadaPem },
        { o: 'o segredo SNIPER_PUBLICAR_NIGHTLY no GitHub', cmd: 'gh', args: ['secret', 'set', 'SNIPER_PUBLICAR_NIGHTLY'], input: publicar },
        { o: 'o sha256 da chave de publicação no Worker', cmd: 'npx', args: ['--yes', 'wrangler@4', 'secret', 'put', 'NIGHTLY_PUBLICAR_SHA256'], input: sha, cwd: path.join(raiz, 'site') }
    ];
    for (const p of passos) {
        const r = correr(p.cmd, p.args, { cwd: p.cwd || raiz, input: p.input });
        if (r.status !== 0) throw new Error(`não consegui gravar ${p.o}: ${(r.stderr || '').trim().slice(0, 300)}. O instalar.sh ficou como estava; corre outra vez.`);
        log(`[nightly] gravei ${p.o}.`);
    }
    fs.writeFileSync(instalador, novo);
    log('[nightly] a chave pública nova está no instalar.sh (CHAVE_NIGHTLY): faz commit e push dela.');
}

if (require.main === module) {
    try { configurarNightly(); } catch (err) { console.error(`[nightly] ${/** @type {Error} */ (err).message}`); process.exit(1); }
}

module.exports = { configurarNightly, comChaveNightly };
