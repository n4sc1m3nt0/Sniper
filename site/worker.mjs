// O Worker de rodrigonascimento.dev (R493, D411). Os ficheiros da release vêm do bucket R2 `sniper-releases`, com o tipo e a cache que
// o `npm run lancar` lhes deu (o latest.json e o instalar.sh sem cache; os ficheiros com versão, imutáveis). Tudo o resto são os
// ficheiros estáticos do site (o site em Astro, construído para `dist/` pelo `npm run build`; R499). Do R2 só se lê, e só o que tem
// nome de ficheiro da release.
// R505 (pedido do dono): conta as instalações e as atualizações no Analytics Engine (`CONTAGEM`), sem nada no browser. Cada ponto
// diz só o que foi (instalador, latest, zip), a versão do zip, a origem (curl, node ou outro) e o canal; nunca o IP, o país, o
// User-Agent nem a chave.
// R514 (D419, D420): três canais. O `stable` é a raiz de sempre, aberta a todos. O `beta` e o `nightly` vivem em `beta/` e `nightly/`
// no R2: o `latest.json`, o `instalar.sh` e as `NOTAS.md` deles são públicos, os zips só saem com a chave de um tester aprovado para esse canal
// (`Authorization: Bearer <chave>`). A tabela `testers` do D1 guarda só o sha256 da chave. A única escrita é a inscrição de um
// tester (`POST /api/testers`): fica pendente até o dono a aprovar no Mac dele (`npm run testers`).

const FICHEIRO = /^(instalar\.sh|latest\.json|NOTAS\.md|sniper-v\d+\.\d+\.\d+(?:-beta\.\d+)?\.zip(?:\.sha256|\.sig)?)$/;
const CANAIS_FECHADOS = new Set(['beta', 'nightly']);
const CONTADOS = /^(?:(instalar)\.sh|(latest)\.json|sniper-v(\d+\.\d+\.\d+(?:-beta\.\d+)?)\.zip)$/;
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,180}\.[a-z]{2,24}$/i;
const SISTEMAS = new Set(['mac', 'linux']);
const TEXTO = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache' };

/** Conta um descarregamento; um erro aqui nunca chega a quem descarrega. @param {any} env @param {string} canal @param {string} ficheiro @param {Request} pedido */
function contar(env, canal, ficheiro, pedido) {
    const c = CONTADOS.exec(ficheiro);
    if (!c || !env.CONTAGEM) return;
    const ua = pedido.headers.get('user-agent') || '';
    const origem = ua.startsWith('curl/') ? 'curl' : /^node(?:\b|$)/.test(ua) ? 'node' : 'outro';
    const tipo = c[1] ? 'instalador' : c[2] ? 'latest' : 'zip';
    try { env.CONTAGEM.writeDataPoint({ blobs: [tipo, c[3] || '', origem, canal], indexes: [tipo] }); } catch { /* contar é secundário */ }
}

/** O sha256 de um texto, em hexadecimal. @param {string} texto */
async function sha256(texto) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Se o pedido traz a chave de um tester aprovado para o canal: 'sem-chave', 'recusada' ou 'ok'. @param {Request} pedido @param {any} env @param {string} canal */
async function acesso(pedido, env, canal) {
    const m = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(pedido.headers.get('authorization') || '');
    if (!m) return 'sem-chave';
    const tester = await env.TESTERS.prepare('SELECT canais FROM testers WHERE chave_sha256 = ?1 AND estado = \'aprovado\'').bind(await sha256(m[1])).first();
    return tester && String(tester.canais).split(',').includes(canal) ? 'ok' : 'recusada';
}

/** A inscrição de um tester: guarda o email e o sistema como pendente. @param {Request} pedido @param {any} env */
async function inscrever(pedido, env) {
    let campos;
    try { campos = await pedido.formData(); } catch { return new Response('Pedido inválido.\n', { status: 400, headers: TEXTO }); }
    const obrigado = new Response(null, { status: 303, headers: { location: '/testers/obrigado', 'cache-control': 'no-cache' } });
    if (String(campos.get('site') || '')) return obrigado; // o campo escondido: só um robô o preenche
    const email = String(campos.get('email') || '').trim().toLowerCase();
    const sistema = String(campos.get('sistema') || '');
    if (!EMAIL.test(email) || email.length > 254) return new Response('O email não parece válido. Volta atrás e corrige-o.\n', { status: 400, headers: TEXTO });
    if (!SISTEMAS.has(sistema)) return new Response('Escolhe macOS ou Linux.\n', { status: 400, headers: TEXTO });
    if (campos.get('aceito') !== 'sim') return new Response('Para te inscreveres, tens de aceitar a nota de privacidade.\n', { status: 400, headers: TEXTO });
    await env.TESTERS.prepare('INSERT INTO testers (email, sistema, estado, canais, criado) VALUES (?1, ?2, \'pendente\', \'beta\', ?3) ON CONFLICT(email) DO NOTHING')
        .bind(email, sistema, new Date().toISOString()).run();
    return obrigado;
}

/** @param {Request} pedido @param {{ RELEASES: any, ASSETS: { fetch: (r: Request) => Promise<Response> }, TESTERS?: any, CONTAGEM?: any }} env */
async function fetch(pedido, env) {
    const caminho = new URL(pedido.url).pathname;
    if (caminho === '/api/testers' && pedido.method === 'POST' && env.TESTERS) return inscrever(pedido, env);
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') {
        return new Response('Só GET e HEAD.\n', { status: 405, headers: { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' } });
    }
    const partes = caminho.slice(1).split('/');
    const canal = partes.length === 2 && CANAIS_FECHADOS.has(partes[0]) ? partes[0] : partes.length === 1 ? 'stable' : null;
    const ficheiro = canal ? partes[partes.length - 1] : '';
    if (!canal || !FICHEIRO.test(ficheiro)) return env.ASSETS.fetch(pedido);
    const fechado = canal !== 'stable' && ficheiro.startsWith('sniper-v'); // nos canais fechados, só os zips pedem a chave
    if (fechado) {
        const a = env.TESTERS ? await acesso(pedido, env, canal) : 'recusada';
        if (a === 'sem-chave') return new Response(`O canal ${canal} é só para os beta testers: instala com a tua chave.\n`, { status: 401, headers: { ...TEXTO, 'www-authenticate': 'Bearer' } });
        if (a === 'recusada') return new Response(`Esta chave não dá acesso ao canal ${canal}.\n`, { status: 403, headers: TEXTO });
    }
    const chave = canal === 'stable' ? ficheiro : `${canal}/${ficheiro}`;
    const cabeca = pedido.method === 'HEAD';
    const objeto = cabeca ? await env.RELEASES.head(chave) : await env.RELEASES.get(chave);
    if (!objeto) return new Response('Não encontrado.\n', { status: 404, headers: TEXTO });
    if (!cabeca) contar(env, canal, ficheiro, pedido);
    const h = new Headers();
    objeto.writeHttpMetadata(h);
    h.set('etag', objeto.httpEtag);
    h.set('x-content-type-options', 'nosniff');
    if (fechado) h.set('cache-control', 'private, no-store'); // atrás da chave: nenhuma cache partilhada o guarda
    return new Response(cabeca ? null : objeto.body, { headers: h });
}

export default { fetch };
