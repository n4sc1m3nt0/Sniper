'use strict';

// R514 (D420): os beta testers, no Mac do dono. Mexe no D1 do site (`sniper-testers`) através do wrangler:
//   npm run testers -- listar                        os computadores ligados e as chaves antigas que ainda valem
//   npm run testers -- revogar <email>               tira a chave antiga e desliga todos os computadores (a inscrição fica)
//   npm run testers -- apagar <email>                apaga a inscrição e os computadores (quando o tester pede)
//   npm run testers -- diagnostico <código>          traz um diagnóstico enviado por um tester para diagnosticos/ (R515, D422)
// R530 (o dono: «Avança com tudo»): aprovar faz-se só no painel /dev do site, onde se escreve também o email de boas-vindas. Já não
// há chaves para gerar nem para mandar: cada computador liga-se à conta do tester com um código (site/ligacoes.mjs).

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
    const [acao, alvo] = argv;
    if (acao === 'diagnostico') { // R515 (D422): do bucket privado para a pasta diagnosticos/ (fora do git)
        if (!/^[a-hjkmnp-z2-9]{8}$/.test(String(alvo || ''))) throw new Error(`Isso não é um código de diagnóstico: «${String(alvo || '').slice(0, 20)}» (são 8 letras e algarismos).`);
        const path = require('node:path');
        const destino = path.join(raiz, 'diagnosticos', `${alvo}.json`);
        require('node:fs').mkdirSync(path.dirname(destino), { recursive: true });
        const r = correr('npx', ['--yes', 'wrangler@4', 'r2', 'object', 'get', `sniper-diagnosticos/${alvo}.json`, '--file', destino, '--remote']);
        if (r.status !== 0) throw new Error(`Não foi possível trazer o diagnóstico ${alvo}: não existe, já passaram 30 dias, ou o wrangler não tem sessão.`);
        return log(`Diagnóstico ${alvo} em ${destino}.`);
    }
    if (acao === 'listar') {
        const computadores = d1(correr, 'SELECT email, nome, canais, criado, usado FROM dispositivos ORDER BY email, criado');
        log(computadores.length ? 'Computadores ligados:' : 'Ainda nenhum computador ligado.');
        for (const c of computadores) log(`${c.email.padEnd(36)} ${String(c.nome).padEnd(24)} ${c.canais.padEnd(13)} ligado ${String(c.criado).slice(0, 10)}, ${c.usado ? `usado ${String(c.usado).slice(0, 10)}` : 'ainda sem uso'}`);
        const chaves = d1(correr, 'SELECT email, sistema, estado, canais, criado FROM testers WHERE chave_sha256 IS NOT NULL ORDER BY criado');
        if (chaves.length) log('Chaves antigas que ainda valem (trocam-se sozinhas no próximo sniper atualizar):');
        for (const l of chaves) log(`${l.email.padEnd(36)} ${l.sistema.padEnd(6)} ${l.estado.padEnd(9)} ${l.canais.padEnd(13)} ${String(l.criado).slice(0, 10)}`);
        return;
    }
    if (acao === 'aprovar') throw new Error('Aprovar faz-se no painel do site, em https://rodrigonascimento.dev/dev: lá escreves também o email de boas-vindas.');
    if (!['revogar', 'apagar'].includes(acao)) {
        throw new Error('Uso: npm run testers -- listar | revogar <email> | apagar <email> | diagnostico <código>');
    }
    const email = emailValido(alvo);
    if (acao === 'revogar') {
        d1(correr, `UPDATE testers SET estado = 'revogado', chave_sha256 = NULL WHERE email = '${email}'; DELETE FROM dispositivos WHERE email = '${email}'`);
        return log(`${email} revogado: a chave antiga e os computadores dele deixaram de valer. Revoga-o também no painel /dev, para o perfil.`);
    }
    d1(correr, `DELETE FROM testers WHERE email = '${email}'; DELETE FROM dispositivos WHERE email = '${email}'`);
    log(`${email} apagado, com os computadores dele.`);
}

if (require.main === module) {
    correrComando(process.argv.slice(2)).catch(e => { console.error(`[testers] ${e.message}`); process.exit(1); });
}

module.exports = { correrComando };
