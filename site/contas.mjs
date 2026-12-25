// R521 (D431): o lado do Worker das contas dos testers. As contas vivem no Supabase; os downloads continuam aqui, na Cloudflare.
// O portal apaga a conta (`DELETE /api/conta`) com a sua sessão do Supabase; os computadores ligam-se à conta em ligacoes.mjs (R530).
// Uma sessão só vale se o JWT estiver assinado por uma das chaves públicas do projeto (JWKS), dentro da validade, do emissor certo e
// de alguém com sessão. O perfil lê-se com a sessão da própria pessoa, para as regras do Supabase (RLS) decidirem o que vê.

import { dentroDoLimite } from './limites.mjs';

const NAO_GUARDAR = { 'content-type': 'application/json', 'cache-control': 'no-store' };
const responder = (/** @type {number} */ status, /** @type {any} */ corpo) => new Response(`${JSON.stringify(corpo)}\n`, { status, headers: NAO_GUARDAR });
const ALGORITMOS = { ES256: { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' }, RS256: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } };
const JWKS_VALIDADE_MS = 10 * 60_000;
/** @type {Map<string, { ate: number, chaves: any[] }>} */
const cacheJwks = new Map();

const deBase64Url = (/** @type {string} */ t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (t.length % 4)) % 4)), c => c.charCodeAt(0));
const paraJson = (/** @type {string} */ t) => JSON.parse(new TextDecoder().decode(deBase64Url(t)));

/** As chaves públicas do projeto, guardadas 10 minutos. @param {string} base @param {boolean} [renovar] */
async function chavesPublicas(base, renovar = false) {
    const guardado = cacheJwks.get(base);
    if (!renovar && guardado && guardado.ate > Date.now()) return guardado.chaves;
    const r = await globalThis.fetch(`${base}/auth/v1/.well-known/jwks.json`);
    if (!r.ok) throw new Error(`JWKS respondeu ${r.status}`);
    const chaves = (await r.json())?.keys ?? [];
    cacheJwks.set(base, { ate: Date.now() + JWKS_VALIDADE_MS, chaves });
    return chaves;
}

/**
 * A sessão do pedido, ou null. Confere o JWT do Supabase: algoritmo assimétrico, chave do JWKS, assinatura, validade, emissor,
 * audiência e papel.
 * @param {Request} pedido @param {any} env @returns {Promise<{ id: string, email: string, token: string, aal: string, metodos: string[], admin: boolean } | null>}
 */
export async function sessao(pedido, env) {
    if (!env.SUPABASE_URL) return null;
    const token = (/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(pedido.headers.get('authorization') || '') || [])[1];
    if (!token || token.length > 8192) return null;
    try {
        const [c, p, s] = token.split('.');
        const cabeca = paraJson(c);
        const algoritmo = ALGORITMOS[/** @type {'ES256'|'RS256'} */ (cabeca.alg)];
        if (!algoritmo || typeof cabeca.kid !== 'string') return null;
        let jwk = (await chavesPublicas(env.SUPABASE_URL)).find(k => k.kid === cabeca.kid);
        if (!jwk) jwk = (await chavesPublicas(env.SUPABASE_URL, true)).find(k => k.kid === cabeca.kid); // chaves rodadas
        if (!jwk) return null;
        const chave = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, n: jwk.n, e: jwk.e }, algoritmo, false, ['verify']);
        const valida = await crypto.subtle.verify(algoritmo, chave, deBase64Url(s), new TextEncoder().encode(`${c}.${p}`));
        if (!valida) return null;
        const corpo = paraJson(p);
        const agora = Date.now() / 1000;
        const audiencias = Array.isArray(corpo.aud) ? corpo.aud : [corpo.aud];
        if (typeof corpo.exp !== 'number' || corpo.exp <= agora) return null;
        if (corpo.iss !== `${env.SUPABASE_URL}/auth/v1` || !audiencias.includes('authenticated') || corpo.role !== 'authenticated') return null;
        if (typeof corpo.sub !== 'string' || !/^[0-9a-f-]{36}$/.test(corpo.sub)) return null;
        const metodos = Array.isArray(corpo.amr) ? corpo.amr.map((/** @type {any} */ a) => String(a?.method ?? a)) : [];
        // R526: o dono é admin só pela app_metadata (que só a chave secreta escreve), como a e_admin() do Supabase
        const admin = corpo.app_metadata?.papel === 'admin';
        return { id: corpo.sub, email: String(corpo.email || '').toLowerCase(), token, aal: String(corpo.aal || 'aal1'), metodos, admin };
    } catch {
        return null;
    }
}

/** O perfil, lido com a sessão da pessoa. @param {any} env @param {{ id: string, token: string }} s */
export async function perfil(env, s) {
    const r = await globalThis.fetch(`${env.SUPABASE_URL}/rest/v1/perfis?select=email,nome,sistema,estado,canais,criado,pedido&id=eq.${s.id}`, {
        headers: { apikey: env.SUPABASE_PUBLICAVEL, authorization: `Bearer ${s.token}`, accept: 'application/json' }
    });
    if (!r.ok) return null;
    return (await r.json())?.[0] ?? null;
}

/**
 * R543 (D468): a resposta que recusa uma ação que desliga ou apaga, se a conta tem um segundo fator e esta sessão não o confirmou; null se
 * pode seguir. Quem não tem segundo fator segue. Se o Supabase não disser, não se apaga nada.
 * @param {any} env @param {{ token: string, aal: string }} s
 */
export async function recusaSemSegundoFator(env, s) {
    if (s.aal === 'aal2') return null;
    let fatores;
    try {
        const r = await globalThis.fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_PUBLICAVEL, authorization: `Bearer ${s.token}` } });
        if (!r.ok) throw new Error(`respondeu ${r.status}`);
        fatores = (await r.json())?.factors ?? [];
    } catch { return responder(502, { erro: 'não consegui confirmar a tua sessão: não mudei nada. Tenta outra vez.' }); }
    return fatores.some((/** @type {any} */ f) => f?.status === 'verified') ? responder(403, { erro: 'confirma o segundo fator primeiro' }) : null;
}

// R530: o portal já não gera chaves (`POST /api/conta/chave` saiu); cada computador liga-se à conta em ligacoes.mjs.

/** `DELETE /api/conta`: desliga os computadores e a chave antiga na D1 e apaga a conta no Supabase. @param {Request} pedido @param {any} env */
export async function apagarConta(pedido, env) {
    const s = await sessao(pedido, env);
    if (!s) return responder(401, { erro: 'sessão inválida: entra outra vez' });
    const recusa = await recusaSemSegundoFator(env, s);
    if (recusa) return recusa;
    const email = (await perfil(env, s))?.email || s.email;
    if (email) {
        await env.TESTERS.prepare('DELETE FROM testers WHERE email = ?1').bind(email).run();
        await env.TESTERS.prepare('DELETE FROM dispositivos WHERE email = ?1 OR conta = ?2').bind(String(email).toLowerCase(), s.id).run(); // R530, R531
    }
    const r = await globalThis.fetch(`${env.SUPABASE_URL}/rest/v1/rpc/apagar_a_minha_conta`, {
        method: 'POST', headers: { apikey: env.SUPABASE_PUBLICAVEL, authorization: `Bearer ${s.token}`, 'content-type': 'application/json' }, body: '{}'
    });
    if (!r.ok) return responder(502, { erro: 'a chave foi revogada, mas a conta não se apagou: tenta outra vez' });
    return responder(200, { apagada: true });
}

const AVISO_JANELA_MS = 15 * 60_000;

/**
 * `POST /api/conta/inscrita`: o browser chama-o logo depois de criar a conta, e o dono recebe um email. Só para contas criadas há
 * menos de 15 minutos, para não se poder usar como um envio de emails à vontade.
 * @param {Request} pedido @param {any} env @param {{ waitUntil(p: Promise<any>): void }} ctx
 */
export async function contaInscrita(pedido, env, ctx) {
    const s = await sessao(pedido, env);
    if (!s) return responder(401, { erro: 'sessão inválida: entra outra vez' });
    const p = await perfil(env, s);
    // R531: avisa do pedido de acesso (feito ao criar a conta ou mais tarde, dentro dela), só se for recente e estiver pendente
    const recente = p && p.estado === 'pendente' && Date.now() - Date.parse(p.pedido || p.criado) < AVISO_JANELA_MS;
    if (recente && env.AVISO && env.AVISO_PARA && await dentroDoLimite(env.LIMITE_AVISOS, `inscrita:${s.id}`)) {
        const quem = p.nome ? `${String(p.nome).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80)} (${p.email})` : p.email;
        ctx.waitUntil(env.AVISO.send({
            to: env.AVISO_PARA, from: { email: 'avisos@rodrigonascimento.dev', name: 'sniper' },
            subject: `Pedido de acesso à beta: ${quem}`,
            text: `${quem} pediu acesso à beta (${p.sistema === 'mac' ? 'macOS' : 'Linux'}).\n\nAprova-o no painel: https://rodrigonascimento.dev/dev\n`
        }).catch((/** @type {any} */ e) => console.error('aviso da conta nova falhou:', e?.message || e)));
    }
    return responder(200, { ok: true });
}

// R526 (item 12): o painel do dono (/dev) e o aviso dos relatos.
const EMAIL_VALIDO = /^[^\s@<>"'`;\\]{1,64}@[^\s@<>"'`;\\]{1,180}\.[a-z]{2,24}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A sessão do dono (admin e segundo fator), ou a resposta que a recusa. @param {Request} pedido @param {any} env */
async function sessaoDoDono(pedido, env) {
    const s = await sessao(pedido, env);
    if (!s) return { recusa: responder(401, { erro: 'sessão inválida: entra outra vez' }) };
    if (!s.admin || s.aal !== 'aal2') return { recusa: responder(403, { erro: 'só o dono, com o segundo fator' }) };
    return { s };
}

/** O corpo JSON do pedido (até 4 KB), ou null. @param {Request} pedido */
async function corpoJson(pedido) {
    try { const t = await pedido.text(); return t.length > 4096 ? null : JSON.parse(t); } catch { return null; }
}

/** `GET /api/dev/diagnosticos`: os diagnósticos guardados (os últimos 100), sem o conteúdo. @param {Request} pedido @param {any} env */
export async function diagnosticosDoDono(pedido, env) {
    const { recusa } = await sessaoDoDono(pedido, env);
    if (recusa) return recusa;
    const lista = await env.DIAGNOSTICOS.list({ limit: 100, include: ['customMetadata'] });
    const diagnosticos = (lista.objects || []).map((/** @type {any} */ o) => ({
        codigo: String(o.key).replace(/\.json$/, ''), tester: String(o.customMetadata?.tester || '?'), recebido: new Date(o.uploaded).toISOString(), bytes: o.size
    })).sort((/** @type {any} */ a, /** @type {any} */ b) => b.recebido.localeCompare(a.recebido));
    return responder(200, { diagnosticos });
}

/** `POST /api/dev/revogar` { email }: tira a chave de download da D1. @param {Request} pedido @param {any} env */
export async function revogarDoDono(pedido, env) {
    const { recusa } = await sessaoDoDono(pedido, env);
    if (recusa) return recusa;
    const corpo = await corpoJson(pedido);
    const email = String(corpo?.email || '').trim().toLowerCase();
    if (!EMAIL_VALIDO.test(email)) return responder(400, { erro: 'email inválido' });
    const conta = UUID.test(String(corpo?.id || '')) ? String(corpo.id) : null; // R531: os computadores presos à conta
    await env.TESTERS.prepare("UPDATE testers SET estado = 'revogado', chave_sha256 = NULL WHERE email = ?1").bind(email).run();
    await env.TESTERS.prepare('DELETE FROM dispositivos WHERE email = ?1 OR conta = ?2').bind(email, conta).run(); // R530: desliga-lhe todos os computadores
    return responder(200, { revogado: email });
}

/**
 * `POST /api/relato` { id }: o aviso ao dono de um relato acabado de enviar. Lê-o com a sessão da pessoa (as regras do Supabase só lhe
 * mostram os seus) e só avisa se estiver enviado há menos de 15 minutos (não serve para mandar emails à vontade).
 * @param {Request} pedido @param {any} env @param {{ waitUntil(p: Promise<any>): void }} ctx
 */
export async function relatoEnviado(pedido, env, ctx) {
    const s = await sessao(pedido, env);
    if (!s) return responder(401, { erro: 'sessão inválida: entra outra vez' });
    const id = String((await corpoJson(pedido))?.id || '');
    if (!UUID.test(id)) return responder(400, { erro: 'relato inválido' });
    const r = await globalThis.fetch(`${env.SUPABASE_URL}/rest/v1/relatos?select=titulo,texto,estado,enviado&id=eq.${id}`, {
        headers: { apikey: env.SUPABASE_PUBLICAVEL, authorization: `Bearer ${s.token}`, accept: 'application/json' }
    });
    const relato = r.ok ? (await r.json())?.[0] : null;
    const recente = relato && relato.estado === 'enviado' && Date.now() - Date.parse(relato.enviado) < AVISO_JANELA_MS;
    if (recente && env.AVISO && env.AVISO_PARA && await dentroDoLimite(env.LIMITE_AVISOS, `relato:${id}`)) {
        ctx.waitUntil(env.AVISO.send({
            to: env.AVISO_PARA, from: { email: 'avisos@rodrigonascimento.dev', name: 'sniper' },
            subject: `Relato novo: ${String(relato.titulo).slice(0, 120)} (${s.email})`,
            text: `${s.email} enviou um relato.\n\n${String(relato.titulo).slice(0, 120)}\n\n${String(relato.texto).slice(0, 8000)}\n\nVê-o e marca-o como visto em https://rodrigonascimento.dev/dev\n`
        }).catch((/** @type {any} */ e) => console.error('aviso do relato falhou:', e?.message || e)));
    }
    return responder(200, { ok: true });
}
