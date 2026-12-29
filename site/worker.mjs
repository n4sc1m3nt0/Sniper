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
// R515 (D424, D422): mais duas escritas, ambas atrás de uma chave. O CI publica as nightlies em `PUT /api/nightly/<ficheiro>` com uma
// chave de publicação (o Worker guarda só o sha256, no segredo NIGHTLY_PUBLICAR_SHA256) que só escreve em `nightly/`, só ficheiros com
// nome de nightly (nunca o instalar.sh), nunca por cima de um ficheiro com versão, e o latest.json só depois do zip. Um tester aprovado
// envia um diagnóstico em `POST /api/diagnostico`: vai para o bucket privado DIAGNOSTICOS (apaga ao fim de 30 dias) e volta um código.

import { paginaReleases, notasPorLer } from './releases-html.mjs';
import historico from '../src/historico-releases.js';
import { dentroDoLimite, enderecoDe } from './limites.mjs';
import { apagarConta, contaInscrita, diagnosticosDoDono, revogarDoDono, relatoEnviado } from './contas.mjs';
import { irParaLigar, pedirLigacao, verLigacao, confirmarLigacao, tokenDaLigacao, trocarChave, acessoDe, dispositivosDaConta, desligarDispositivo } from './ligacoes.mjs';

const VERSAO = '\\d+\\.\\d+\\.\\d+(?:-beta\\.\\d+(?:\\.nightly\\.\\d{12})?)?';
const FICHEIRO = new RegExp(`^(instalar\\.sh|latest\\.json|releases\\.json|NOTAS\\.md|sniper-v${VERSAO}\\.zip(?:\\.sha256|\\.sig)?)$`);
const NIGHTLY = /^\d+\.\d+\.\d+-beta\.\d+\.nightly\.\d{12}$/;
const DA_NIGHTLY = /^(?:latest\.json|releases\.json|NOTAS\.md|sniper-v(\d+\.\d+\.\d+-beta\.\d+\.nightly\.\d{12})\.zip(?:\.sha256|\.sig)?)$/;
const MAX_NIGHTLY = 64 * 1024 * 1024;
const MAX_DIAGNOSTICO = 1024 * 1024;
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789'; // sem i, l, o, 0 e 1, que se confundem ao ditar
const CANAIS_FECHADOS = new Set(['beta', 'nightly']);
const CONTADOS = new RegExp(`^(?:(instalar)\\.sh|(latest)\\.json|sniper-v(${VERSAO})\\.zip)$`);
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

/**
 * Se o pedido traz a ligação de um computador (R530) ou, na transição, a chave antiga de um tester aprovado para o canal:
 * 'sem-chave', 'recusada' ou 'ok'. @param {Request} pedido @param {any} env @param {string} canal
 */
async function acesso(pedido, env, canal) {
    const m = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(pedido.headers.get('authorization') || '');
    if (!m) return 'sem-chave';
    const a = await acessoDe(env, m[1]);
    return a && a.canais.includes(canal) ? 'ok' : 'recusada';
}

/**
 * R519 (D429): avisa o dono por email de uma inscrição nova. Corre depois da resposta e nunca lança: se falhar, a inscrição fica feita.
 * @param {any} env @param {string} email @param {string} sistema
 */
async function avisarInscricao(env, email, sistema) {
    if (!env.AVISO || !env.AVISO_PARA) return;
    const nome = sistema === 'mac' ? 'macOS' : 'Linux';
    try {
        await env.AVISO.send({
            to: env.AVISO_PARA,
            from: { email: 'avisos@rodrigonascimento.dev', name: 'sniper' },
            subject: `Nova inscrição na beta: ${email}`,
            text: [
                `${email} inscreveu-se como beta tester (${nome}).`,
                '',
                'Para aprovar, e escrever-lhe o email de boas-vindas: https://rodrigonascimento.dev/dev'
            ].join('\n')
        });
    } catch (err) {
        console.log(`[aviso] o email da inscrição não saiu: ${/** @type {any} */ (err)?.code || /** @type {Error} */ (err)?.message}`);
    }
}

/**
 * A inscrição de um tester: guarda o email e o sistema como pendente e, se for nova, avisa o dono (R519).
 * @param {Request} pedido @param {any} env @param {{ waitUntil?: (p: Promise<any>) => void }} [ctx]
 */
async function inscrever(pedido, env, ctx) {
    // R543: com as contas abertas, esta inscrição (de antes delas) só servia para encher a D1 e o correio do dono com emails por confirmar
    if (env.SUPABASE_URL) return new Response('A inscrição na beta faz-se criando conta, e isso precisa de JavaScript. Liga-o no browser e volta a https://rodrigonascimento.dev/testers\n', { status: 410, headers: TEXTO });
    let campos;
    try { campos = await pedido.formData(); } catch { return new Response('Pedido inválido.\n', { status: 400, headers: TEXTO }); }
    const obrigado = new Response(null, { status: 303, headers: { location: '/testers/obrigado', 'cache-control': 'no-cache' } });
    if (String(campos.get('site') || '')) return obrigado; // o campo escondido: só um robô o preenche
    const email = String(campos.get('email') || '').trim().toLowerCase();
    const sistema = String(campos.get('sistema') || '');
    if (!EMAIL.test(email) || email.length > 254) return new Response('O email não parece válido. Volta atrás e corrige-o.\n', { status: 400, headers: TEXTO });
    if (!SISTEMAS.has(sistema)) return new Response('Escolhe macOS ou Linux.\n', { status: 400, headers: TEXTO });
    if (campos.get('aceito') !== 'sim') return new Response('Para te inscreveres, tens de aceitar a nota de privacidade.\n', { status: 400, headers: TEXTO });
    const r = await env.TESTERS.prepare('INSERT INTO testers (email, sistema, estado, canais, criado) VALUES (?1, ?2, \'pendente\', \'beta\', ?3) ON CONFLICT(email) DO NOTHING')
        .bind(email, sistema, new Date().toISOString()).run();
    if (r?.meta?.changes === 1) { // só uma inscrição nova avisa
        const aviso = avisarInscricao(env, email, sistema);
        if (ctx?.waitUntil) ctx.waitUntil(aviso); else await aviso;
    }
    return obrigado;
}

const json = (/** @type {number} */ status, /** @type {any} */ corpo) => new Response(`${JSON.stringify(corpo)}\n`, { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const bearer = (/** @type {Request} */ pedido) => (/^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(pedido.headers.get('authorization') || '') || [])[1];
async function hex(/** @type {ArrayBuffer} */ dados) {
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', dados))].map(b => b.toString(16).padStart(2, '0')).join('');
}
/** O corpo, se couber no máximo; senão null. @param {Request} pedido @param {number} max */
async function corpoAte(pedido, max) {
    if (Number(pedido.headers.get('content-length') || 0) > max) return null;
    const dados = await pedido.arrayBuffer();
    return dados.byteLength > max ? null : dados;
}

/** Uma nightly publicada pelo CI (R515, D424). @param {Request} pedido @param {any} env @param {string} ficheiro */
async function publicarNightly(pedido, env, ficheiro) {
    const chave = bearer(pedido);
    if (!chave) return json(401, { erro: 'falta a chave de publicação' });
    if (!env.NIGHTLY_PUBLICAR_SHA256 || (await sha256(chave)) !== env.NIGHTLY_PUBLICAR_SHA256) return json(403, { erro: 'chave de publicação recusada' });
    const m = DA_NIGHTLY.exec(ficheiro);
    if (!m) return json(400, { erro: 'só ficheiros de uma nightly' });
    const dados = await corpoAte(pedido, MAX_NIGHTLY);
    if (!dados) return json(413, { erro: 'grande demais' });
    const destino = `nightly/${ficheiro}`;
    const comVersao = Boolean(m[1]);
    if (comVersao && await env.RELEASES.head(destino)) return json(409, { erro: `${ficheiro} já existe: um ficheiro com versão não se substitui` });
    if (ficheiro === 'latest.json') {
        let j;
        try { j = JSON.parse(new TextDecoder().decode(dados)); } catch { return json(400, { erro: 'o latest.json não é JSON' }); }
        if (!j || typeof j.versao !== 'string' || !NIGHTLY.test(j.versao) || j.ficheiro !== `sniper-v${j.versao}.zip`) return json(400, { erro: 'o latest.json não é de uma nightly' });
        for (const f of [j.ficheiro, `${j.ficheiro}.sha256`, `${j.ficheiro}.sig`]) {
            if (!await env.RELEASES.head(`nightly/${f}`)) return json(409, { erro: `falta ${f}: o latest.json vai por último` });
        }
    }
    if (ficheiro === 'releases.json') { // R516: só um histórico de nightlies que se percebe
        try { historico.lerHistoricoNightly(new TextDecoder().decode(dados)); } catch { return json(400, { erro: 'o histórico das nightlies não se percebe' }); }
    }
    const tipo = ficheiro.endsWith('.zip') ? 'application/zip' : ficheiro.endsWith('.json') ? 'application/json' : ficheiro.endsWith('.md') ? 'text/markdown; charset=utf-8' : 'text/plain; charset=utf-8';
    await env.RELEASES.put(destino, dados, { httpMetadata: { contentType: tipo, cacheControl: comVersao ? 'public, max-age=31536000, immutable' : 'no-cache' } });
    return json(201, { ficheiro: destino, sha256: await hex(dados) });
}

/**
 * R522: o aviso ao dono de cada diagnóstico recebido. Leva o código, o tester, a versão, o canal, o nome dos registos e o comando que
 * o descarrega; nunca o conteúdo dos registos. Uma falha no envio fica no registo do Worker e não estraga a receção.
 * @param {any} env @param {string} codigo @param {string} email @param {Uint8Array} dados
 */
async function avisarDiagnostico(env, codigo, email, dados) {
    if (!env.AVISO || !env.AVISO_PARA) return;
    let d = {};
    try { d = JSON.parse(new TextDecoder().decode(dados)) || {}; } catch { /* já foi conferido */ }
    const texto = (/** @type {any} */ v) => (typeof v === 'string' ? v.slice(0, 80) : '?');
    const ficheiros = d && typeof (/** @type {any} */ (d).ficheiros) === 'object' ? Object.keys(/** @type {any} */ (d).ficheiros) : [];
    try {
        await env.AVISO.send({
            to: env.AVISO_PARA,
            from: { email: 'avisos@rodrigonascimento.dev', name: 'sniper' },
            subject: `Diagnóstico novo: ${codigo} (${email})`,
            text: [
                `${email} enviou um diagnóstico.`,
                '',
                `Código: ${codigo}`,
                `Versão: ${texto(/** @type {any} */ (d).versao)} (canal ${texto(/** @type {any} */ (d).canal)})`,
                `Sistema: ${texto(/** @type {any} */ (d).sistema)}`,
                `Registos: ${ficheiros.length ? ficheiros.join(', ') : 'nenhum'}`,
                '',
                'Para o ler (na pasta site/ do Sniper):',
                `npx wrangler r2 object get sniper-diagnosticos/${codigo}.json --remote --pipe`,
                '',
                'Apaga-se sozinho ao fim de 30 dias.'
            ].join('\n')
        });
    } catch (e) {
        console.error('aviso do diagnóstico falhou:', /** @type {any} */ (e)?.message || e);
    }
}

/** O diagnóstico de um tester aprovado (R515, D422). @param {Request} pedido @param {any} env @param {{ waitUntil?: (p: Promise<any>) => void }} [ctx] */
async function receberDiagnostico(pedido, env, ctx) {
    const chave = bearer(pedido);
    if (!chave) return json(401, { erro: 'falta a ligação deste computador: corre sniper entrar' });
    const tester = await acessoDe(env, chave); // R530: a ligação do computador ou, na transição, a chave antiga
    if (!tester) return json(403, { erro: 'este computador já não está ligado a um tester aprovado: corre sniper entrar' });
    if (!(await dentroDoLimite(env.LIMITE, `diagnostico:${tester.email}`))) return json(429, { erro: 'enviaste diagnósticos a mais: espera um minuto' });
    const dados = await corpoAte(pedido, MAX_DIAGNOSTICO);
    if (!dados) return json(413, { erro: 'o diagnóstico é grande demais (máximo 1 MB)' });
    try { JSON.parse(new TextDecoder().decode(dados)); } catch { return json(400, { erro: 'o diagnóstico não é JSON' }); }
    const aleatorio = crypto.getRandomValues(new Uint8Array(8));
    const codigo = [...aleatorio].map(b => LETRAS[b % LETRAS.length]).join('');
    await env.DIAGNOSTICOS.put(`${codigo}.json`, dados, { httpMetadata: { contentType: 'application/json' }, customMetadata: { tester: String(tester.email), recebido: new Date().toISOString() } });
    const aviso = avisarDiagnostico(env, codigo, String(tester.email), dados);
    if (ctx?.waitUntil) ctx.waitUntil(aviso); else await aviso;
    return json(201, { codigo });
}

// R517 (D427, o dono: «Enquanto não houver uma versão stable, não há instalação pública.»): a raiz só distribui versões stable.
const PAGINAS_DA_INSTALACAO = new Set(['/', '/instalar', '/testers/obrigado']);
const SEM_STABLE = 'Ainda não há uma versão stable do sniper, por isso ainda não há instalação pública. As betas são só para os beta testers: inscreve-te em https://rodrigonascimento.dev/testers';
const INSTALADOR_SEM_STABLE = `#!/usr/bin/env bash\n# O sniper ainda não tem uma versão stable (R517, D427).\nprintf '%s\\n' '${SEM_STABLE}.' >&2\nexit 1\n`;

/** A versão stable publicada na raiz, ou null (sem latest.json, ou com uma beta). @param {any} env */
async function stableDaRaiz(env) {
    const o = await env.RELEASES.get('latest.json');
    if (!o) return null;
    try {
        const v = JSON.parse(await new Response(o.body).text())?.versao;
        return typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v) ? v : null;
    } catch { return null; }
}

/** Uma página com as duas versões da instalação: fica a que vale agora. @param {Request} pedido @param {any} env */
async function paginaDaInstalacao(pedido, env) {
    const r = await env.ASSETS.fetch(new Request(pedido.url));
    if (!r.ok || !(r.headers.get('content-type') || '').includes('text/html')) return r;
    const h = new Headers(r.headers);
    h.set('cache-control', 'public, max-age=60');
    h.delete('etag');
    // R577: o Início desenha o ciclo da demonstração com o Ink, que mede com WebAssembly. O `_headers` não serve: na raiz junta a regra `/` à geral em vez de a trocar, e valiam as duas
    const csp = h.get('content-security-policy');
    if (csp && new URL(pedido.url).pathname === '/') h.set('content-security-policy', csp.replace("script-src 'self';", "script-src 'self' 'wasm-unsafe-eval';"));
    if (pedido.method === 'HEAD') return new Response(null, { headers: h });
    const fica = (await stableDaRaiz(env)) ? 'se-stable' : 'sem-stable';
    const sai = fica === 'se-stable' ? 'sem-stable' : 'se-stable';
    const html = (await r.text()).replace(new RegExp(`<!--${sai}-->[\\s\\S]*?<!--/${sai}-->`, 'g'), '').replace(new RegExp(`<!--/?${fica}-->`, 'g'), '');
    return new Response(html, { headers: h });
}

/** A página Releases, desenhada com o histórico do R2 (R516, D426). @param {Request} pedido @param {any} env */
async function releases(pedido, env) {
    const casca = await env.ASSETS.fetch(new Request(new URL('/releases', pedido.url)));
    if (!casca.ok) return casca;
    const h = new Headers(casca.headers); // R543: com os cabeçalhos de segurança do site (a CSP, o HSTS), que os ficheiros estáticos já trazem
    h.set('content-type', 'text/html; charset=utf-8');
    h.set('cache-control', 'public, max-age=60');
    h.set('x-content-type-options', 'nosniff');
    h.delete('etag');
    h.delete('content-length');
    if (pedido.method === 'HEAD') return new Response(null, { headers: h });
    const ler = async (/** @type {string} */ chave) => { const o = await env.RELEASES.get(chave); return o ? o.text() : null; };
    const [historico, nightly] = await Promise.all([ler('releases.json'), ler('nightly/releases.json')]);
    /** @type {Record<string, string | null>} */
    const notas = {};
    await Promise.all(notasPorLer(historico).map(async ({ versao, chave }) => { notas[versao] = await ler(chave); }));
    return new Response(paginaReleases(await casca.text(), { historico, nightly, notas }).html, { headers: h });
}

/**
 * @param {Request} pedido @param {{ RELEASES: any, ASSETS: { fetch: (r: Request) => Promise<Response> }, TESTERS?: any, CONTAGEM?: any, DIAGNOSTICOS?: any, NIGHTLY_PUBLICAR_SHA256?: string, AVISO?: any, AVISO_PARA?: string }} env
 * @param {{ waitUntil?: (p: Promise<any>) => void }} [ctx]
 */
async function fetch(pedido, env, ctx) {
    const caminho = new URL(pedido.url).pathname;
    if (caminho === '/api/testers' && pedido.method === 'POST' && env.TESTERS) return inscrever(pedido, env, ctx);
    if (caminho.startsWith('/api/nightly/') && pedido.method === 'PUT') return publicarNightly(pedido, env, caminho.slice('/api/nightly/'.length));
    if (caminho === '/ligar') return irParaLigar(pedido); // R530: o endereço curto que o terminal mostra
    if (caminho === '/api/ligar/pedido' && pedido.method === 'POST' && env.TESTERS) { // R530
        if (!(await dentroDoLimite(env.LIMITE, `ligar:${enderecoDe(pedido)}`))) return json(429, { erro: 'pediste ligações a mais: espera um minuto e tenta outra vez' });
        return pedirLigacao(pedido, env);
    }
    if (caminho === '/api/ligar/ver' && pedido.method === 'POST' && env.TESTERS) return verLigacao(pedido, env);
    if (caminho === '/api/ligar/confirmar' && pedido.method === 'POST' && env.TESTERS) return confirmarLigacao(pedido, env);
    if (caminho === '/api/ligar/token' && pedido.method === 'POST' && env.TESTERS) return tokenDaLigacao(pedido, env);
    if (caminho === '/api/ligar/trocar' && pedido.method === 'POST' && env.TESTERS) return trocarChave(pedido, env);
    if (caminho === '/api/conta/dispositivos' && pedido.method === 'GET' && env.TESTERS) return dispositivosDaConta(pedido, env);
    if (caminho === '/api/conta/dispositivos' && pedido.method === 'DELETE' && env.TESTERS) return desligarDispositivo(pedido, env);
    if (caminho === '/api/conta' && pedido.method === 'DELETE' && env.TESTERS) return apagarConta(pedido, env);
    if (caminho === '/api/conta/inscrita' && pedido.method === 'POST') return contaInscrita(pedido, env, ctx);
    if (caminho === '/api/dev/diagnosticos' && pedido.method === 'GET' && env.DIAGNOSTICOS) return diagnosticosDoDono(pedido, env); // R526 (item 12)
    if (caminho === '/api/dev/revogar' && pedido.method === 'POST' && env.TESTERS) return revogarDoDono(pedido, env);
    if (caminho === '/api/relato' && pedido.method === 'POST') return relatoEnviado(pedido, env, ctx);
    if (caminho === '/api/diagnostico' && pedido.method === 'POST' && env.TESTERS && env.DIAGNOSTICOS) return receberDiagnostico(pedido, env, ctx);
    if (caminho === '/releases' && (pedido.method === 'GET' || pedido.method === 'HEAD')) return releases(pedido, env);
    if (PAGINAS_DA_INSTALACAO.has(caminho) && (pedido.method === 'GET' || pedido.method === 'HEAD')) return paginaDaInstalacao(pedido, env);
    if (caminho.startsWith('/a/')) { // R521: um 404 aqui não pode herdar o «imutável» dos ficheiros que existem
        const r = await env.ASSETS.fetch(pedido);
        if (r.status !== 404) return r;
        const h = new Headers(r.headers);
        h.set('cache-control', 'no-store');
        return new Response(r.body, { status: 404, headers: h });
    }
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') {
        return new Response('Só GET e HEAD.\n', { status: 405, headers: { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' } });
    }
    const partes = caminho.slice(1).split('/');
    const canal = partes.length === 2 && CANAIS_FECHADOS.has(partes[0]) ? partes[0] : partes.length === 1 ? 'stable' : null;
    const ficheiro = canal ? partes[partes.length - 1] : '';
    if (!canal || !FICHEIRO.test(ficheiro)) return env.ASSETS.fetch(pedido);
    if (canal === 'stable' && ficheiro !== 'releases.json') { // R517: a raiz só distribui versões stable
        if (/^sniper-v\d+\.\d+\.\d+-/.test(ficheiro)) return new Response('Na raiz só há versões stable.\n', { status: 404, headers: TEXTO });
        if (!(await stableDaRaiz(env))) {
            if (ficheiro === 'instalar.sh') return new Response(pedido.method === 'HEAD' ? null : INSTALADOR_SEM_STABLE, { headers: { ...TEXTO, 'cache-control': 'no-cache' } });
            return new Response(`${SEM_STABLE}\n`, { status: 404, headers: TEXTO });
        }
    }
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
