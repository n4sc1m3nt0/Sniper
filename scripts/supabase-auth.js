#!/usr/bin/env node
// R521 (D431): a configuração da entrada das contas no Supabase, a partir do repositório. Os modelos dos emails estão em
// supabase/templates e aplicam-se pela API de gestão do Supabase, com a palavra-passe mínima (12); o resto da configuração da entrada (o endereço do site, o código
// de 6 algarismos, as palavras-passe, o SMTP do Resend, o segundo fator) confere-se e diz-se o que está mal, sem lhe mexer.
//
//   npm run supabase-auth              mostra o que difere (não muda nada)
//   npm run supabase-auth -- --aplicar muda os modelos e volta a ler para confirmar
//
// A chave de acesso é a do `npx supabase login`: lê-se do porta-chaves do macOS (ou de SUPABASE_ACCESS_TOKEN) e nunca se mostra.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const PROJETO = 'kdugwsihfujrjrxixdvm';
const API = `https://api.supabase.com/v1/projects/${PROJETO}/config/auth`;
const PASTA = path.join(__dirname, '..', 'supabase', 'templates');
const MODELOS = { magic_link: 'entrar.html', confirmation: 'confirmar-inscricao.html', reauthentication: 'confirmar-mudanca.html', email_change: 'mudar-email.html' };
// R531 (D457): os avisos (sem código), noutros campos da API: `mailer_*_<tipo>_notification`, ligados com `mailer_notifications_<tipo>_enabled`.
const AVISOS = { email_changed: 'email-mudado.html' };

/** Os campos da API que este script gere: o assunto e o corpo de cada modelo, e a palavra-passe mínima. */
function desejado() {
    /** @type {Record<string, string | number | boolean>} */
    // R531: mudar o email confirma-se com um só código, mandado para o email novo; o antigo recebe o aviso
    const d = { password_min_length: 12, mailer_secure_email_change_enabled: false };
    const ler = (/** @type {string} */ ficheiro) => {
        const html = fs.readFileSync(path.join(PASTA, ficheiro), 'utf8');
        const assunto = (/Assunto: «([^»]+)»/.exec(html) || [])[1];
        if (!assunto) throw new Error(`${ficheiro}: falta a linha «Assunto: «...»» no comentário`);
        return { assunto, corpo: html.replace(/<!--[\s\S]*?-->\n?/g, '') };
    };
    for (const [tipo, ficheiro] of Object.entries(MODELOS)) {
        const { assunto, corpo } = ler(ficheiro);
        d[`mailer_subjects_${tipo}`] = assunto;
        d[`mailer_templates_${tipo}_content`] = corpo;
    }
    for (const [tipo, ficheiro] of Object.entries(AVISOS)) {
        const { assunto, corpo } = ler(ficheiro);
        d[`mailer_notifications_${tipo}_enabled`] = true;
        d[`mailer_subjects_${tipo}_notification`] = assunto;
        d[`mailer_templates_${tipo}_notification_content`] = corpo;
    }
    return d;
}

/** O que mudar: só os campos geridos que diferem do que está no Supabase. @param {Record<string, any>} remoto */
function mudancas(remoto) {
    /** @type {Record<string, string | number | boolean>} */
    const m = {};
    for (const [k, v] of Object.entries(desejado())) if (remoto[k] !== v) m[k] = v;
    return m;
}

/** O resto da configuração da entrada, conferido; devolve frases, nunca valores secretos. @param {Record<string, any>} c */
function conferir(c) {
    const p = [];
    if (c.site_url !== 'https://rodrigonascimento.dev') p.push(`o «Site URL» devia ser https://rodrigonascimento.dev (está ${JSON.stringify(c.site_url)})`);
    if (Number(c.mailer_otp_length) !== 6) p.push(`o código por email devia ter 6 algarismos (tem ${c.mailer_otp_length})`);
    if (!(Number(c.password_min_length) >= 12)) p.push(`a palavra-passe mínima devia ser 12 ou mais (está ${c.password_min_length})`);
    if (c.smtp_host !== 'smtp.resend.com' || String(c.smtp_port) !== '465' || c.smtp_user !== 'resend' || !/@mail\.rodrigonascimento\.dev$/.test(c.smtp_admin_email || '')) {
        p.push('o SMTP devia ser o do Resend (smtp.resend.com, 465, resend, remetente em mail.rodrigonascimento.dev)');
    }
    if (c.external_email_enabled === false) p.push('a entrada por email está desligada');
    if (c.mfa_totp_enroll_enabled === false || c.mfa_totp_verify_enabled === false) p.push('o segundo fator (TOTP) está desligado');
    return p;
}

function chaveDeAcesso() {
    if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN;
    try {
        const t = execFileSync('security', ['find-generic-password', '-s', 'Supabase CLI', '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        return t.startsWith('go-keyring-base64:') ? Buffer.from(t.slice('go-keyring-base64:'.length), 'base64').toString('utf8') : t;
    } catch {
        throw new Error('não encontrei a chave do Supabase: corre primeiro `npx supabase login`');
    }
}

/** @param {string} metodo @param {any} [corpo] */
async function pedir(metodo, corpo) {
    const r = await fetch(API, {
        method: metodo,
        headers: { authorization: `Bearer ${chaveDeAcesso()}`, 'content-type': 'application/json' },
        body: corpo ? JSON.stringify(corpo) : undefined
    });
    if (!r.ok) throw new Error(`a API do Supabase respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return r.json();
}

async function principal() {
    const aplicar = process.argv.includes('--aplicar');
    const remoto = await pedir('GET');
    const m = mudancas(remoto);
    const problemas = conferir(remoto);
    console.log(Object.keys(m).length ? `Por atualizar: ${Object.keys(m).join(', ')}` : 'A configuração gerida está igual à do repositório.');
    for (const p of problemas) console.log(`Atenção: ${p}.`);
    if (!aplicar || !Object.keys(m).length) return;
    await pedir('PATCH', m);
    const falta = Object.keys(mudancas(await pedir('GET')));
    if (falta.length) throw new Error(`depois de aplicar, ainda diferem: ${falta.join(', ')}`);
    console.log('Aplicado e conferido.');
}

module.exports = { desejado, mudancas, conferir };
if (require.main === module) principal().catch(e => { console.error(`supabase-auth: ${e.message}`); process.exit(1); });
