const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// R577 (D511): o Início mostra o ciclo da demonstração, desenhado pelo Ink no browser, que mede com WebAssembly. Só o Início o permite.
const SITE = path.join(__dirname, '..', 'site');
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'";
const pedir = async (/** @type {string} */ caminho, metodo = 'GET') => {
    const { default: worker } = await import(pathToFileURL(path.join(SITE, 'worker.mjs')).href);
    const env = { RELEASES: { get: async () => null, head: async () => null }, ASSETS: { fetch: async () => new Response('<main></main>', { headers: { 'content-type': 'text/html', 'content-security-policy': CSP } }) } };
    return worker.fetch(new Request(`https://exemplo.pt${caminho}`, { method: metodo }), env);
};

test('577: o Início leva uma só política, com o WebAssembly a mais; as outras páginas ficam como estavam', async () => {
    for (const metodo of ['GET', 'HEAD']) assert.equal((await pedir('/', metodo)).headers.get('content-security-policy'), CSP.replace("'self';", "'self' 'wasm-unsafe-eval';"));
    assert.equal((await pedir('/instalar')).headers.get('content-security-policy'), CSP);
    assert.match(fs.readFileSync(path.join(SITE, 'public', '_headers'), 'utf8'), /script-src 'self';/, 'o Worker troca exatamente este texto');
});

test('577: o Início respeita o movimento reduzido, a poupança de dados e o telemóvel, e volta às imagens se algo falhar', () => {
    const script = fs.readFileSync(path.join(SITE, 'src', 'scripts', 'sessao.ts'), 'utf8');
    assert.match(script, /prefers-reduced-motion: reduce/);
    assert.match(script, /saveData/);
    assert.match(script, /max-width: 40rem/);
    assert.match(script, /correrAoVivo\(vivo\)\.catch\(comImagens\)/);
});

test('579: as linhas do ciclo desenham-se dentro do grupo que dá a letra de largura fixa, como na imagem fixa', async () => {
    const { svg } = await import(pathToFileURL(path.join(SITE, 'scripts', 'terminal-svg.mjs')).href);
    const vazio = svg('', 'x'), grupos = [...vazio.matchAll(/<g [^>]*>/g)].map(m => m[0]);
    assert.equal(grupos.length, 1); assert.match(grupos[0], /font-family="'JetBrains Mono Terminal'[^"]*monospace"/); assert.match(grupos[0], /font-size="14"/);
    const guiao = fs.readFileSync(path.join(SITE, 'src', 'scripts', 'sessao.ts'), 'utf8');
    assert.match(guiao, /querySelector\('svg > g\[font-family\]'\)/); assert.match(guiao, /=> grupo\.appendChild\(/);
});

test('598: o terminal do site tem uma só letra, na página e dentro das imagens, com todos os caracteres que a demonstração escreve', () => {
    const fontes = ['regular', 'bold'].map(n => fs.readFileSync(path.join(SITE, 'src', 'fontes', `terminal-${n}.ttf`)));
    const css = fs.readFileSync(path.join(SITE, 'src', 'styles', 'site.css'), 'utf8');
    for (const n of ['regular', 'bold']) assert.match(css, new RegExp(`font-family: 'JetBrains Mono Terminal';[^}]*terminal-${n}\\.ttf`));
    assert.match(css, /--mono: "JetBrains Mono Variable", "JetBrains Mono Terminal"/, 'o que falta à primeira vem da segunda');
    assert.match(fs.readFileSync(path.join(SITE, 'src', 'scripts', 'sessao.ts'), 'utf8'), /await Promise\.all\(.*document\.fonts\.load/);
    /** Os caracteres de uma TrueType: a tabela `cmap`, formato 4. @param {Buffer} f */
    const caracteres = f => {
        const tabelas = Array.from({ length: f.readUInt16BE(4) }, (_, i) => 12 + i * 16), cmap = f.readUInt32BE(/** @type {number} */ (tabelas.find(t => f.toString('latin1', t, t + 4) === 'cmap')) + 8);
        const sub = Array.from({ length: f.readUInt16BE(cmap + 2) }, (_, i) => cmap + f.readUInt32BE(cmap + 8 + i * 8)).find(s => f.readUInt16BE(s) === 4);
        assert.ok(sub);
        const n = f.readUInt16BE(sub + 6) / 2, todos = new Set();
        for (let i = 0; i < n; i++) for (let c = f.readUInt16BE(sub + 16 + 2 * n + 2 * i); c <= f.readUInt16BE(sub + 14 + 2 * i) && c < 0xFFFF; c++) todos.add(c);
        return todos;
    };
    const ha = fontes.map(caracteres), pasta = path.join(SITE, 'public', 'demo');
    for (const nome of fs.readdirSync(pasta)) {
        const imagem = fs.readFileSync(path.join(pasta, nome), 'utf8');
        for (const f of fontes) assert.ok(imagem.includes(f.toString('base64')), `${nome}: a letra vai dentro`);
        for (const [, familia] of imagem.matchAll(/font-family="([^"]*)"/g)) assert.match(familia, /^'JetBrains Mono Terminal'/, nome);
        const escrito = [...imagem.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]).join('');
        assert.deepEqual([...new Set(escrito)].filter(c => ha.some(h => !h.has(c.codePointAt(0)))), [], nome);
    }
});
