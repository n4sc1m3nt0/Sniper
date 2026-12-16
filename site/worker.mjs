// O Worker de rodrigonascimento.dev (R493, D411). Os ficheiros da release vêm do bucket R2 `sniper-releases`, com o tipo e a cache que
// o `npm run lancar` lhes deu (o latest.json e o instalar.sh sem cache; os ficheiros com versão, imutáveis). Tudo o resto são os
// ficheiros estáticos do site (o site em Astro, construído para `dist/` pelo `npm run build`; R499). Só se lê do R2 o que tem nome de ficheiro da
// release, e só com GET ou HEAD: o Worker não escreve nada e não tem segredos.

const RELEASE = /^\/(instalar\.sh|latest\.json|NOTAS\.md|sniper-v\d+\.\d+\.\d+(?:-beta\.\d+)?\.zip(?:\.sha256|\.sig)?)$/;

/** @param {Request} pedido @param {{ RELEASES: any, ASSETS: { fetch: (r: Request) => Promise<Response> } }} env */
async function fetch(pedido, env) {
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') {
        return new Response('Só GET e HEAD.\n', { status: 405, headers: { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' } });
    }
    const m = RELEASE.exec(new URL(pedido.url).pathname);
    if (!m) return env.ASSETS.fetch(pedido);
    const cabeca = pedido.method === 'HEAD';
    const objeto = cabeca ? await env.RELEASES.head(m[1]) : await env.RELEASES.get(m[1]);
    if (!objeto) return new Response('Não encontrado.\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache' } });
    const h = new Headers();
    objeto.writeHttpMetadata(h);
    h.set('etag', objeto.httpEtag);
    h.set('x-content-type-options', 'nosniff');
    return new Response(cabeca ? null : objeto.body, { headers: h });
}

export default { fetch };
