'use strict';

// R514 (D420): os beta testers, no Mac do dono. Mexe na tabela `testers` do D1 do site (`sniper-testers`) através do wrangler:
//   npm run testers -- listar
//   npm run testers -- aprovar <email> [--nightly] [--sem-rascunho]
//                                                    gera a chave, mostra-a uma vez e guarda só o sha256; dá o email de boas-vindas
//                                                    e, no Mac, abre-o como rascunho (R518, D428)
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

/**
 * Abre um URL no Mac (o rascunho do email); noutros sistemas não faz nada. R527: dentro de um teste (node --test) recusa, para um
 * teste que se esqueça de trocar esta função nunca abrir rascunhos no Mail do dono.
 * @param {string} url
 */
function abrirDeVerdade(url) {
    if (process.env.NODE_TEST_CONTEXT) throw new Error('abrir um URL a sério não se faz dentro de um teste: passa a opção abrir');
    if (process.platform === 'darwin') spawnSync('open', [url], { stdio: 'ignore' });
}

const SITE = 'https://rodrigonascimento.dev';
/**
 * O email de boas-vindas de um tester aprovado (R518, D428): a chave, o comando do canal e o que fazer a seguir.
 * @param {string} chave @param {boolean} nightly
 */
function emailDeBoasVindas(chave, nightly) {
    const comando = `curl -fsSL ${SITE}/beta/instalar.sh | bash -s -- --chave ${chave}${nightly ? ' --canal nightly' : ''}`;
    const assunto = 'O teu acesso à beta do sniper';
    const corpo = [
        'Olá,',
        '',
        `O teu acesso à beta do sniper foi aprovado${nightly ? ', com as nightlies (uma versão por noite, do código mais recente)' : ''}.`,
        '',
        'Para instalar, abre o Terminal (macOS ou Linux) e cola:',
        '',
        comando,
        '',
        `A tua chave é pessoal: não a partilhes. É ela que te deixa instalar e atualizar ${nightly ? 'as nightlies' : 'as betas'}.`,
        '',
        'A seguir:',
        '- Para passares à versão mais recente: sniper atualizar.',
        '- Se algo correr mal: sniper enviar-diagnostico. Mostra-te o que vai enviar, sem os teus dados; responde a este email com o código que te der e com o que aconteceu.',
        `- O guia dos testers, com tudo isto e mais: ${SITE}/testers/guia`,
        '',
        'Obrigado por testares!'
    ].join('\n');
    return { assunto, corpo, comando };
}

/** @param {string[]} argv @param {{ correr?: Correr, log?: (t: string) => void, raiz?: string, abrir?: (url: string) => void }} [op] */
async function correrComando(argv, { correr = correrDeVerdade, log = console.log, raiz = require('node:path').join(__dirname, '..'), abrir = abrirDeVerdade } = {}) {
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
        throw new Error('Uso: npm run testers -- listar | aprovar <email> [--nightly] [--sem-rascunho] | revogar <email> | apagar <email> | diagnostico <código>');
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
        const { assunto, corpo } = emailDeBoasVindas(chave, canais.includes('nightly'));
        log(`Email para ${email} (é a única vez que a chave aparece: no site fica só a impressão digital dela):`);
        log('');
        log(`Assunto: ${assunto}`);
        log('');
        log(corpo);
        if (!resto.includes('--sem-rascunho')) {
            abrir(`mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`);
            log('');
            log('Abri-o como rascunho no teu programa de email: confere e carrega em enviar.');
        }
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

module.exports = { correrComando, abrirDeVerdade };
