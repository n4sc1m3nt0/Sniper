// R530 (o dono: «Temos que rever todo o sistema de acesso às betas», «Avança com tudo»): cada computador liga-se à conta do tester,
// como uma TV que se liga a uma conta. Nunca há uma chave para copiar, mandar por email ou guardar.
//   1. `POST /api/ligar/pedido` { nome }: o terminal recebe um código curto (para mostrar) e um segredo (só dele). Vale 10 minutos.
//   2. `POST /api/ligar/ver` e `POST /api/ligar/confirmar` { codigo }: a pessoa, com sessão no site, vê o nome do computador e confirma.
//      Só um perfil aprovado confirma, e quem entrou com a palavra-passe precisa do segundo fator (D431).
//   3. `POST /api/ligar/token` { pedido }: o terminal troca o segredo pela ligação deste computador, uma só vez.
// Na D1 ficam só os sha256 (do segredo e da ligação). A ligação abre os zips dos canais que o perfil tinha ao confirmar; a conta lista
// e desliga os seus computadores; o dono, ao revogar, desliga-os todos. As chaves antigas (R514 a R529) trocam-se por uma ligação em
// `POST /api/ligar/trocar` e deixam de valer.
import { sessao, perfil, recusaSemSegundoFator } from './contas.mjs';

const NAO_GUARDAR = { 'content-type': 'application/json', 'cache-control': 'no-store' };
const responder = (/** @type {number} */ status, /** @type {any} */ corpo) => new Response(`${JSON.stringify(corpo)}\n`, { status, headers: NAO_GUARDAR });
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0 e 1, que se confundem ao ler
const VALIDADE_MS = 10 * 60_000;
const INTERVALO_S = 3;
const MAX_PENDENTES = 500;
const SEGREDO = /^[A-Za-z0-9_-]{43}$/;
const CHAVE_ANTIGA = /^[A-Za-z0-9_-]{20,200}$/;

const sha256 = async (/** @type {string} */ t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
/** 32 bytes aleatórios em base64url (43 caracteres). */
const segredoNovo = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Um código de 8 letras do alfabeto, sem viés (as amostras de fora do alfabeto deitam-se fora), escrito «ABCD-EFGH». */
function codigoNovo() {
    let c = '';
    while (c.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && c.length < 8) c += ALFABETO[b % ALFABETO.length];
    return `${c.slice(0, 4)}-${c.slice(4)}`;
}
/** O código como a pessoa o escreveu (minúsculas, espaços, sem hífen), na forma guardada; null se não tiver 8 letras do alfabeto. @param {unknown} t */
function codigoLido(t) {
    const so = String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return so.length === 8 && [...so].every(l => ALFABETO.includes(l)) ? `${so.slice(0, 4)}-${so.slice(4)}` : null;
}
/** O nome do computador, sem caracteres de controlo, até 60 caracteres. @param {unknown} t */
const nomeLimpo = (t) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'computador';
/** O corpo JSON do pedido (até 4 KB), ou {}. @param {Request} pedido */
async function corpoJson(pedido) {
    try { const t = await pedido.text(); return t.length > 4096 ? {} : JSON.parse(t) || {}; } catch { return {}; }
}
const limite = () => new Date(Date.now() - VALIDADE_MS).toISOString();
const bearer = (/** @type {Request} */ pedido) => (/^Bearer\s+(\S+)$/.exec(pedido.headers.get('authorization') || '') || [])[1] || '';

/**
 * Junta o computador à D1 e devolve a ligação em claro (só esta vez). R531: com o id da conta, quando se sabe (a chave antiga só
 * sabe o email; a conta adota-o quando listar os computadores).
 * @param {any} env @param {string} email @param {string} nome @param {string} canais @param {string | null} conta
 */
async function novoDispositivo(env, email, nome, canais, conta) {
    const token = segredoNovo();
    const id = segredoNovo().slice(0, 16);
    await env.TESTERS.prepare('INSERT INTO dispositivos (id, email, nome, canais, token_sha256, criado, conta) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
        .bind(id, email, nome, canais, await sha256(token), new Date().toISOString(), conta).run();
    return token;
}

/** `/ligar?codigo=`: manda para a conta, que confirma a ligação; só um código bem escrito segue. @param {Request} pedido */
export function irParaLigar(pedido) {
    const codigo = codigoLido(new URL(pedido.url).searchParams.get('codigo')) || '';
    return new Response(null, { status: 302, headers: { location: `/conta?ligar=${codigo}#ligar`, 'cache-control': 'no-store' } });
}

/** `POST /api/ligar/pedido` { nome }. @param {Request} pedido @param {any} env */
export async function pedirLigacao(pedido, env) {
    const nome = nomeLimpo((await corpoJson(pedido)).nome);
    await env.TESTERS.prepare('DELETE FROM ligacoes WHERE criado < ?1').bind(limite()).run();
    const pendentes = await env.TESTERS.prepare('SELECT count(*) AS n FROM ligacoes').first();
    if (Number(pendentes?.n) >= MAX_PENDENTES) return responder(429, { erro: 'há pedidos de ligação a mais: tenta daqui a uns minutos' });
    const segredo = segredoNovo();
    for (let tentativa = 0; tentativa < 5; tentativa++) {
        const codigo = codigoNovo();
        try {
            await env.TESTERS.prepare('INSERT INTO ligacoes (pedido_sha256, codigo, nome, criado) VALUES (?1, ?2, ?3, ?4)')
                .bind(await sha256(segredo), codigo, nome, new Date().toISOString()).run();
        } catch { continue; } // o código já existia: tira outro
        const url = `${new URL(pedido.url).origin}/ligar?codigo=${codigo}`;
        return responder(201, { codigo, pedido: segredo, url, intervalo: INTERVALO_S, expira: VALIDADE_MS / 1000 });
    }
    return responder(503, { erro: 'não consegui criar o pedido: tenta outra vez' });
}

/** O pedido pendente com este código, dentro da validade. @param {any} env @param {string} codigo */
const pendentePorCodigo = (env, codigo) => env.TESTERS.prepare("SELECT * FROM ligacoes WHERE codigo = ?1 AND estado = 'pendente' AND criado >= ?2").bind(codigo, limite()).first();

/** `POST /api/ligar/ver` { codigo }: o nome do computador, para a pessoa saber o que confirma. @param {Request} pedido @param {any} env */
export async function verLigacao(pedido, env) {
    const s = await sessao(pedido, env);
    if (!s) return responder(401, { erro: 'sessão inválida: entra outra vez' });
    const codigo = codigoLido((await corpoJson(pedido)).codigo);
    if (!codigo) return responder(400, { erro: 'o código tem 8 letras e algarismos, como o terminal o mostra' });
    const l = await pendentePorCodigo(env, codigo);
    if (!l) return responder(404, { erro: 'não encontrei esse código: pode ter passado dos 10 minutos. Pede outro no terminal.' });
    return responder(200, { codigo, nome: l.nome, criado: l.criado });
}

/** `POST /api/ligar/confirmar` { codigo }. @param {Request} pedido @param {any} env */
export async function confirmarLigacao(pedido, env) {
    const s = await sessao(pedido, env);
    if (!s) return responder(401, { erro: 'sessão inválida: entra outra vez' });
    if (s.metodos.includes('password') && s.aal !== 'aal2') return responder(403, { erro: 'entraste com a palavra-passe: confirma o segundo fator primeiro' });
    const codigo = codigoLido((await corpoJson(pedido)).codigo);
    if (!codigo) return responder(400, { erro: 'o código tem 8 letras e algarismos, como o terminal o mostra' });
    const p = await perfil(env, s);
    if (!p || p.estado !== 'aprovado') return responder(403, { erro: 'o teu acesso ainda não foi aprovado' });
    const l = await pendentePorCodigo(env, codigo);
    if (!l) return responder(404, { erro: 'não encontrei esse código: pode ter passado dos 10 minutos. Pede outro no terminal.' });
    const canais = (Array.isArray(p.canais) ? p.canais : ['beta']).filter((/** @type {string} */ c) => c === 'beta' || c === 'nightly');
    await env.TESTERS.prepare("UPDATE ligacoes SET estado = 'confirmada', email = ?1, canais = ?2, conta = ?3 WHERE pedido_sha256 = ?4 AND estado = 'pendente'")
        .bind(String(p.email || s.email).toLowerCase(), canais.join(','), s.id, l.pedido_sha256).run();
    return responder(200, { nome: l.nome });
}

/** `POST /api/ligar/token` { pedido }: 202 enquanto espera; 201 com a ligação, uma só vez. @param {Request} pedido @param {any} env */
export async function tokenDaLigacao(pedido, env) {
    const segredo = String((await corpoJson(pedido)).pedido || '');
    if (!SEGREDO.test(segredo)) return responder(400, { erro: 'pedido inválido' });
    const impressao = await sha256(segredo);
    const l = await env.TESTERS.prepare('SELECT * FROM ligacoes WHERE pedido_sha256 = ?1 AND criado >= ?2').bind(impressao, limite()).first();
    if (!l) return responder(404, { erro: 'o pedido passou dos 10 minutos ou já foi usado: começa outra vez' });
    if (l.estado !== 'confirmada') return responder(202, { estado: 'pendente' });
    // apagar primeiro: se dois pedidos chegarem juntos, só um apaga a linha e só esse recebe a ligação
    const apagado = await env.TESTERS.prepare("DELETE FROM ligacoes WHERE pedido_sha256 = ?1 AND estado = 'confirmada'").bind(impressao).run();
    if (!apagado?.meta?.changes) return responder(404, { erro: 'o pedido já foi usado: começa outra vez' });
    const token = await novoDispositivo(env, l.email, l.nome, l.canais, l.conta ?? null);
    return responder(201, { token, canais: String(l.canais).split(',').filter(Boolean) });
}

/** `POST /api/ligar/trocar` { nome }, com a chave antiga no Bearer: troca-a pela ligação deste computador. @param {Request} pedido @param {any} env */
export async function trocarChave(pedido, env) {
    const chave = bearer(pedido);
    if (!CHAVE_ANTIGA.test(chave)) return responder(401, { erro: 'falta a chave antiga' });
    const t = await env.TESTERS.prepare("SELECT email, canais FROM testers WHERE chave_sha256 = ?1 AND estado = 'aprovado'").bind(await sha256(chave)).first();
    if (!t) return responder(403, { erro: 'esta chave já não vale: liga este computador com sniper entrar' });
    const nome = nomeLimpo((await corpoJson(pedido)).nome);
    const apagada = await env.TESTERS.prepare('UPDATE testers SET chave_sha256 = NULL WHERE chave_sha256 = ?1').bind(await sha256(chave)).run();
    if (!apagada?.meta?.changes) return responder(403, { erro: 'esta chave já não vale: liga este computador com sniper entrar' });
    const token = await novoDispositivo(env, String(t.email).toLowerCase(), nome, String(t.canais), null);
    return responder(201, { token, canais: String(t.canais).split(',').filter(Boolean) });
}

/**
 * O que a ligação (ou, na transição, a chave antiga) dá: o email da conta e os canais, ou null. Regista o último uso da ligação.
 * @param {any} env @param {string} segredo @returns {Promise<{ email: string, canais: string[] } | null>}
 */
export async function acessoDe(env, segredo) {
    if (!CHAVE_ANTIGA.test(segredo)) return null;
    const impressao = await sha256(segredo);
    const d = await env.TESTERS.prepare('SELECT id, email, canais FROM dispositivos WHERE token_sha256 = ?1').bind(impressao).first();
    if (d) {
        await env.TESTERS.prepare('UPDATE dispositivos SET usado = ?1 WHERE id = ?2').bind(new Date().toISOString(), d.id).run();
        return { email: String(d.email), canais: String(d.canais).split(',') };
    }
    const t = await env.TESTERS.prepare("SELECT email, canais FROM testers WHERE chave_sha256 = ?1 AND estado = 'aprovado'").bind(impressao).first();
    return t ? { email: String(t.email), canais: String(t.canais).split(',') } : null;
}

/** `GET /api/conta/dispositivos`: os computadores ligados à conta. @param {Request} pedido @param {any} env */
export async function dispositivosDaConta(pedido, env) {
    const s = await sessao(pedido, env);
    if (!s) return responder(401, { erro: 'sessão inválida: entra outra vez' });
    // R531: os computadores de antes (só com o email) passam para a conta; depois, só conta o id da conta, mesmo que o email mude
    await env.TESTERS.prepare('UPDATE dispositivos SET conta = ?1 WHERE conta IS NULL AND email = ?2').bind(s.id, s.email).run();
    const { results } = await env.TESTERS.prepare('SELECT id, nome, canais, criado, usado FROM dispositivos WHERE conta = ?1 ORDER BY criado DESC').bind(s.id).all();
    return responder(200, { dispositivos: (results || []).map((/** @type {any} */ d) => ({ id: d.id, nome: d.nome, canais: String(d.canais).split(','), criado: d.criado, usado: d.usado ?? null })) });
}

/** `DELETE /api/conta/dispositivos?id=`: desliga um computador da conta. @param {Request} pedido @param {any} env */
export async function desligarDispositivo(pedido, env) {
    const s = await sessao(pedido, env);
    if (!s) return responder(401, { erro: 'sessão inválida: entra outra vez' });
    const recusa = await recusaSemSegundoFator(env, s);
    if (recusa) return recusa;
    const id = new URL(pedido.url).searchParams.get('id') || '';
    const r = await env.TESTERS.prepare('DELETE FROM dispositivos WHERE id = ?1 AND (conta = ?2 OR (conta IS NULL AND email = ?3))').bind(id, s.id, s.email).run();
    if (!r?.meta?.changes) return responder(404, { erro: 'esse computador já não está ligado à tua conta' });
    return responder(200, { desligado: id });
}
