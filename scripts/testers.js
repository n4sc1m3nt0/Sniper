'use strict';

// R514 (D420): os beta testers, no Mac do dono. Mexe na tabela `testers` do D1 do site (`sniper-testers`) através do wrangler:
//   npm run testers -- listar
//   npm run testers -- aprovar <email> [--nightly]   gera a chave, mostra-a uma vez e guarda só o sha256
//   npm run testers -- revogar <email>               tira a chave e o acesso (a inscrição fica)
//   npm run testers -- apagar <email>                apaga a inscrição (quando o tester pede)
//   npm run testers -- diagnostico <código>          traz um diagnóstico enviado por um tester para diagnosticos/ (R515, D422)
// A chave em claro nunca vai para o D1 nem para nenhum registo: só aparece no terminal do dono, para ele a mandar ao tester.

const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const BASE = 'sniper-testers';
const EMAIL = /^[^\s@<>"'`;\\]{1,64}@[^\s@<>"'`;\\]{1,180}\.[a-z]{2,24}$/i;

/** @typedef {{ status: number|null, stdout: string, stderr: string }} Resultado */
/** @typedef {(cmd: string, args: string[]) => Resultado} Correr */

/** @type {Correr} */
function correrDeVerdade(cmd, args) {
    const r = spawnSync(cmd, args, { cwd: require('node:path').join(__dirname, '..', 'site'), encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
    return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

/** @param {string} email */
function emailValido(email) {
    const e = String(email || '').trim().toLowerCase();
    if (!EMAIL.test(e)) throw new Error(`Isso não é um email que eu aceite: «${email}».`);
    return e;
}

/** Corre uma instrução SQL no D1 do site e devolve as linhas. @param {Correr} correr @param {string} sql @returns {any[]} */
function d1(correr, sql) {
    const r = correr('npx', ['--yes', 'wrangler@4', 'd1', 'execute', BASE, '--remote', '--json', '--command', sql]);
    if (r.status !== 0) throw new Error(`O wrangler falhou${r.stderr.trim() ? `: ${r.stderr.trim().slice(-300)}` : ''}. Se não tiver sessão: npx wrangler login.`);
    try { return JSON.parse(r.stdout)[0]?.results ?? []; } catch { throw new Error('Não percebi a resposta do wrangler.'); }
}

/** @param {string[]} argv @param {{ correr?: Correr, log?: (t: string) => void, raiz?: string }} [op] */
async function correrComando(argv, { correr = correrDeVerdade, log = console.log, raiz = require('node:path').join(__dirname, '..') } = {}) {
    const [acao, alvo, ...resto] = argv;
    if (acao === 'diagnostico') { // R515 (D422): do bucket privado para a pasta diagnosticos/ (fora do git)
        if (!/^[a-hjkmnp-z2-9]{8}$/.test(String(alvo || ''))) throw new Error(`Isso não é um código de diagnóstico: «${String(alvo || '').slice(0, 20)}» (são 8 letras e algarismos).`);
        const path = require('node:path');
        const destino = path.join(raiz, 'diagnosticos', `${alvo}.json`);
        require('node:fs').mkdirSync(path.dirname(destino), { recursive: true });
        const r = correr('npx', ['--yes', 'wrangler@4', 'r2', 'object', 'get', `sniper-diagnosticos/${alvo}.json`, '--file', destino, '--remote']);
        if (r.status !== 0) throw new Error(`Não consegui trazer o diagnóstico ${alvo}: não existe, já passaram 30 dias, ou o wrangler não tem sessão.`);
        return log(`Diagnóstico ${alvo} em ${destino}.`);
    }
    if (acao === 'listar') {
        const linhas = d1(correr, 'SELECT email, sistema, estado, canais, criado FROM testers ORDER BY criado');
        if (!linhas.length) return log('Ainda não há inscrições.');
        for (const l of linhas) log(`${l.email.padEnd(36)} ${l.sistema.padEnd(6)} ${l.estado.padEnd(9)} ${l.canais.padEnd(13)} ${String(l.criado).slice(0, 10)}`);
        return;
    }
    if (!['aprovar', 'revogar', 'apagar'].includes(acao)) {
        throw new Error('Uso: npm run testers -- listar | aprovar <email> [--nightly] | revogar <email> | apagar <email> | diagnostico <código>');
    }
    const email = emailValido(alvo);
    if (acao === 'aprovar') {
        const [tester] = d1(correr, `SELECT email, estado FROM testers WHERE email = '${email}'`);
        if (!tester) throw new Error(`${email} não se inscreveu: pede-lhe que se inscreva em https://rodrigonascimento.dev/testers.`);
        const chave = crypto.randomBytes(24).toString('base64url');
        const impressao = crypto.createHash('sha256').update(chave).digest('hex');
        const canais = resto.includes('--nightly') ? 'beta,nightly' : 'beta';
        d1(correr, `UPDATE testers SET estado = 'aprovado', canais = '${canais}', chave_sha256 = '${impressao}', aprovado = '${new Date().toISOString()}' WHERE email = '${email}'`);
        log(`${email} aprovado (${canais}).`);
        log(`Chave: ${chave}`);
        log('Manda-lhe a chave por email, com o comando para instalar a beta:');
        log(`  curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash -s -- --chave ${chave}`);
        if (canais.includes('nightly')) log(`  (para as nightlies, junta no fim: --canal nightly)`);
        log('Esta é a única vez que a chave aparece: no site fica só a impressão digital dela.');
        return;
    }
    if (acao === 'revogar') {
        d1(correr, `UPDATE testers SET estado = 'revogado', chave_sha256 = NULL WHERE email = '${email}'`);
        return log(`${email} revogado: a chave deixou de valer.`);
    }
    d1(correr, `DELETE FROM testers WHERE email = '${email}'`);
    log(`${email} apagado.`);
}

if (require.main === module) {
    correrComando(process.argv.slice(2)).catch(e => { console.error(`[testers] ${e.message}`); process.exit(1); });
}

module.exports = { correrComando };
