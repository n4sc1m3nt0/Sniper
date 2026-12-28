#!/usr/bin/env node
// R533 (D462): os emails de versões novas; desde a R544 (D469) levam as notas da release (`notas-email.js`), e sem notas escritas em
// docs/notas/<versão>.md não sai nenhum. O lançador chama-o no fim, depois de tudo enviado e conferido; também se corre à
// mão, para reenviar (o Resend não envia duas vezes o mesmo aviso: cada email leva uma chave de idempotência por pessoa e versão).
//
//   npm run avisar-versao -- --canal beta --versao 2.1.0-beta.533              avisa
//   npm run avisar-versao -- --canal beta --versao 2.1.0-beta.533 --ensaio     diz quantas contas seriam, sem enviar nada
//
// Quem recebe: as contas aprovadas com os avisos ligados (o perfil, na página Conta) e, no beta, com o canal beta. O nightly não avisa
// (sai uma por noite, do CI). Os destinatários leem-se pela API de gestão do Supabase, com a chave do `npx supabase login` (como o
// `npm run supabase-auth`); os emails vão pelo Resend, de avisos@mail.rodrigonascimento.dev, um por pessoa (ninguém vê os outros).
// A chave do Resend lê-se do porta-chaves do macOS (serviço «sniper-resend») ou de SNIPER_RESEND_API_KEY, e nunca se mostra.
// O registo diz quantos, nunca quem.
'use strict';

const crypto = require('node:crypto');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { emailDasNotas, notasDaVersao, PASTA } = require('./notas-email.js');

const PROJETO = 'kdugwsihfujrjrxixdvm';
const SITE = 'https://rodrigonascimento.dev';
const CANAIS = ['stable', 'beta'];
const INTERVALO_MS = 600; // o Resend aceita 2 pedidos por segundo
const TENTATIVAS = 4;

/** @typedef {{ email: string, nome?: string | null }} Pessoa */
/** @typedef {import('./notas-email.js').Notas} Notas */
/** @typedef {{ status: number, texto: string }} Resposta */

/** O SQL dos destinatários. O canal vem de uma lista fechada: nunca se cola texto de fora. @param {string} canal */
function consultaDosDestinatarios(canal) {
    if (!CANAIS.includes(canal)) throw new Error(`o canal dos avisos é ${CANAIS.join(' ou ')}, não «${canal}»`);
    const doCanal = canal === 'stable' ? '' : ` and '${canal}' = any (canais)`;
    return `select email, nome from public.perfis where estado = 'aprovado' and avisos${doCanal} order by criado`;
}

/** A chave de idempotência: a mesma pessoa e versão dão sempre a mesma, e não leva o email. @param {string} versao @param {string} email */
const chaveDoAviso = (versao, email) => `aviso-v${versao}-${crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 16)}`;

/**
 * Avisa cada pessoa uma vez. Nunca lança por uma pessoa: conta as falhas e segue.
 * @param {{ versao: string, canal: string, notas: Notas | null, ensaio?: boolean, consultar?: (sql: string) => Promise<Pessoa[]>,
 *   enviar?: (corpo: any, chave: string) => Promise<Resposta>, esperar?: (ms: number) => Promise<void>, log?: (l: string) => void }} o
 */
async function avisar({ versao, canal, notas, ensaio = false, consultar = consultarDeVerdade, enviar = enviarDeVerdade,
    esperar = ms => new Promise(r => setTimeout(r, ms)), log = console.log }) {
    const sql = consultaDosDestinatarios(canal);
    if (!notas) {
        log(`[avisos] a v${versao} não tem notas em ${PASTA}/${versao}.md: não sai nenhum email.`);
        return { destinatarios: 0, enviados: 0, falhados: 0 };
    }
    const vistos = new Set();
    const pessoas = (await consultar(sql)).filter(p => {
        const e = String(p.email || '').trim().toLowerCase();
        if (!e || vistos.has(e)) return false;
        vistos.add(e);
        return true;
    });
    const res = { destinatarios: pessoas.length, enviados: 0, falhados: 0 };
    if (ensaio) {
        log(`[avisos] ensaio: a v${versao} (${canal}) avisaria ${pessoas.length} contas. Nada foi enviado.`);
        return res;
    }
    if (!pessoas.length) {
        log(`[avisos] ninguém a avisar da v${versao} (${canal}).`);
        return res;
    }
    log(`[avisos] a avisar ${pessoas.length} contas da v${versao} (${canal})...`);
    for (const [i, p] of pessoas.entries()) {
        if (i) await esperar(INTERVALO_MS);
        const corpo = emailDasNotas({ versao, canal, notas, pessoa: p });
        const chave = chaveDoAviso(versao, p.email);
        let ok = false;
        for (let t = 1; t <= TENTATIVAS && !ok; t++) {
            /** @type {Resposta} */
            let r;
            try { r = await enviar(corpo, chave); } catch (e) { r = { status: 0, texto: String(/** @type {Error} */ (e).message || e) }; }
            if (r.status >= 200 && r.status < 300) ok = true;
            else if ((r.status === 429 || r.status === 0 || r.status >= 500) && t < TENTATIVAS) await esperar(1000 * t);
            else { log(`[avisos] o aviso ${i + 1} de ${pessoas.length} falhou (${r.status}): ${r.texto.slice(0, 200)}`); break; }
        }
        if (ok) res.enviados++; else res.falhados++;
    }
    log(`[avisos] ${res.enviados} de ${pessoas.length} avisos enviados${res.falhados ? `, ${res.falhados} falharam (corre outra vez: os que já foram não se repetem)` : ''}.`);
    return res;
}

/** @param {string} servico @param {string} variavel @param {string} falta */
function doPortaChaves(servico, variavel, falta) {
    if (process.env[variavel]) return /** @type {string} */ (process.env[variavel]);
    try {
        return execFileSync('security', ['find-generic-password', '-s', servico, '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
        throw new Error(falta);
    }
}

/** @param {string} sql @returns {Promise<Pessoa[]>} */
async function consultarDeVerdade(sql) {
    let chave = doPortaChaves('Supabase CLI', 'SUPABASE_ACCESS_TOKEN', 'não encontrei a chave do Supabase: corre primeiro `npx supabase login`');
    if (chave.startsWith('go-keyring-base64:')) chave = Buffer.from(chave.slice('go-keyring-base64:'.length), 'base64').toString('utf8');
    const r = await fetch(`https://api.supabase.com/v1/projects/${PROJETO}/database/query`, {
        method: 'POST',
        headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json' },
        body: JSON.stringify({ query: sql, read_only: true })
    });
    if (!r.ok) throw new Error(`a API do Supabase respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const linhas = await r.json();
    if (!Array.isArray(linhas)) throw new Error('a API do Supabase não devolveu uma lista');
    return linhas;
}

/** @param {any} corpo @param {string} idempotencia @returns {Promise<Resposta>} */
async function enviarDeVerdade(corpo, idempotencia) {
    const chave = doPortaChaves('sniper-resend', 'SNIPER_RESEND_API_KEY',
        'não encontrei a chave do Resend: guarda-a no porta-chaves com `security add-generic-password -s sniper-resend -a sniper -w`');
    const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json', 'idempotency-key': idempotencia },
        body: JSON.stringify(corpo)
    });
    return { status: r.status, texto: await r.text() };
}

/** Uma versão que não foi lançada não se anuncia. @param {string} versao */
async function exigirPublicada(versao) {
    const r = await fetch(`${SITE}/releases.json?conferir=${Date.now()}`);
    const historico = r.ok ? await r.json() : null;
    if (!Array.isArray(historico?.releases) || !historico.releases.some((/** @type {any} */ e) => e && e.versao === versao)) {
        throw new Error(`a v${versao} não está no releases.json do site: lança-a primeiro`);
    }
}

module.exports = { avisar, consultaDosDestinatarios, chaveDoAviso, CANAIS };

if (require.main === module) {
    const arg = (/** @type {string} */ n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : undefined; };
    const canal = arg('--canal');
    const versao = arg('--versao');
    if (!canal || !versao) {
        console.error('Uso: npm run avisar-versao -- --canal stable|beta --versao X.Y.Z [--ensaio]');
        process.exit(1);
    }
    exigirPublicada(versao)
        .then(() => avisar({ versao, canal, notas: notasDaVersao(path.join(__dirname, '..'), versao), ensaio: process.argv.includes('--ensaio') }))
        .then(r => { if (r.falhados) process.exitCode = 1; })
        .catch(e => { console.error(`[avisos] ${e.message}`); process.exit(1); });
}
