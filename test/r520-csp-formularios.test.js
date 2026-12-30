const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R520 (o dono: «Não acontece nada quando me tento inscrever como beta tester»): a CSP do site tinha `form-action 'none'`, e o
// browser recusava enviar o formulário da inscrição sem dizer nada. Todo o formulário do site tem de poder ser enviado: a CSP deixa
// `form-action` para a própria origem, e só para ela.
const SITE = path.join(__dirname, '..', 'site');

/** Os formulários das páginas e o destino de cada um. */
function formularios() {
    /** @type {{ pagina: string, acao: string }[]} */
    const lista = [];
    const paginas = path.join(SITE, 'src', 'pages');
    for (const f of fs.readdirSync(paginas, { recursive: true }).map(String).filter(f => f.endsWith('.astro'))) {
        for (const m of fs.readFileSync(path.join(paginas, f), 'utf8').matchAll(/<form\b[^>]*\baction="([^"]+)"/g)) lista.push({ pagina: f, acao: m[1] });
    }
    return lista;
}

test('520: a CSP deixa enviar os formulários do site para a própria origem, e para mais nenhuma', () => {
    const csp = fs.readFileSync(path.join(SITE, 'public', '_headers'), 'utf8').match(/Content-Security-Policy: (.+)/)?.[1] || '';
    const formAction = csp.match(/form-action ([^;]+)/)?.[1].trim();
    const forms = formularios();
    assert.ok(forms.some(f => f.acao === '/api/testers'), 'a inscrição dos testers é um formulário');
    for (const f of forms) assert.match(f.acao, /^\/[^/]/, `${f.pagina}: o formulário vai para a própria origem`);
    assert.equal(formAction, "'self'", 'com formulários, o form-action é só a própria origem');
});

test('597, 598: as páginas têm uma só CSP, sem WebAssembly (só o Worker o permite, no Início); as imagens da demonstração têm a delas, que só deixa entrar a letra que trazem dentro', () => {
    const csps = [...fs.readFileSync(path.join(SITE, 'public', '_headers'), 'utf8').matchAll(/^ *Content-Security-Policy: (.+)$/gm)].map(m => m[1]);
    assert.equal(csps.length, 2);
    assert.match(csps[0], /script-src 'self';/);
    assert.equal(csps[1], "default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; frame-ancestors 'none'");
    assert.match(fs.readFileSync(path.join(SITE, 'public', '_headers'), 'utf8'), /^\/demo\/\*\n {2}! Content-Security-Policy\n/m);
});
