const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const N = require('../scripts/notas-email.js');

// R544 (D469): o sniper atualiza-se sozinho, por isso o email deixa de pedir que se atualize e passa a levar as notas da release,
// escritas para quem o usa (docs/notas/<versão>.md) e com o aspeto do site. Sem esse ficheiro, a versão sai e ninguém recebe email.
const RAIZ = path.join(__dirname, '..');
const V = '2.1.0-beta.544';
const TEXTO = `# A caça às vagas

O que mudou, numa frase.

## Novo
- **Caça às vagas.** Corre \`npm run caca\` depois das inscrições.
- Um ecrã com o resultado.

## Corrigido
- Já não perde <nada> & "tudo".
`;
const email = (/** @type {any} */ o = {}) => N.emailDasNotas({ versao: V, canal: 'beta', notas: N.lerNotas(TEXTO), pessoa: { email: 'ana@exemplo.invalid', nome: 'Ana' }, ...o });

test('544: as notas leem-se em título, introdução e secções', () => {
    const n = N.lerNotas(TEXTO);
    assert.equal(n.titulo, 'A caça às vagas');
    assert.deepEqual(n.introducao, ['O que mudou, numa frase.']);
    assert.deepEqual(n.seccoes.map(s => [s.titulo, s.pontos.length]), [['Novo', 2], ['Corrigido', 1]]);
    assert.deepEqual(N.lerNotas(TEXTO.replace(/\n/g, '\r\n')), n);
});

test('544: umas notas mal escritas recusam-se, nunca saem cortadas', () => {
    for (const mau of ['', 'sem título\n', '# Só título\n', '# T\n\n## Novo\n', '# T\n\n## Novo\n- a\n\ntexto perdido\n', '# T\n\n- ponto sem secção\n', '# T\n\n## N\n- a\n### sub\n', '# T\n\n# Outro\n\n## N\n- a\n']) {
        assert.throws(() => N.lerNotas(mau), /notas/, JSON.stringify(mau));
    }
});

const TECNICAS = '\n## Detalhes técnicos\n- O pedido leva `If-None-Match`.\n- Outro ponto.\n';
test('549: os detalhes técnicos leem-se à parte, são a última secção e não vão no email', () => {
    const n = N.lerNotas(TEXTO + TECNICAS);
    assert.deepEqual(n.tecnicos, ['O pedido leva `If-None-Match`.', 'Outro ponto.']);
    assert.deepEqual(n.seccoes, N.lerNotas(TEXTO).seccoes, 'não são uma secção de quem usa');
    assert.deepEqual(N.lerNotas(TEXTO).tecnicos, []);
    const e = email({ notas: n });
    assert.deepEqual(e, email(), 'o email fica igual: leva a ligação para as notas todas');
    for (const mau of [`${TEXTO}${TECNICAS}\n## Mais\n- a\n`, `${TEXTO}\n## Detalhes técnicos\n`, `${TEXTO}${TECNICAS}${TECNICAS}`, '# T\n\n## Detalhes técnicos\n- só isto\n']) {
        assert.throws(() => N.lerNotas(mau), /notas/, JSON.stringify(mau));
    }
});

test('544: o assunto e o texto levam as notas, e o email já não manda atualizar', () => {
    const e = email();
    assert.equal(e.subject, 'sniper beta.544: A caça às vagas');
    assert.equal(email({ versao: '2.2.0', canal: 'stable' }).subject, 'sniper 2.2.0: A caça às vagas');
    for (const corpo of [e.text, e.html]) {
        assert.match(corpo, /Olá, Ana\./);
        assert.match(corpo, /Caça às vagas\./);
        assert.match(corpo, /npm run caca/);
        assert.match(corpo, /instala-se sozinha/);
        assert.doesNotMatch(corpo, /sniper atualizar|corre no Terminal/);
        assert.ok(corpo.includes(`https://rodrigonascimento.dev/releases#v-${V}`));
        assert.ok(corpo.includes('https://rodrigonascimento.dev/conta#perfil'));
    }
    assert.doesNotMatch(e.text, /\*\*|`/, 'a versão em texto não mostra as marcas');
    assert.match(e.headers['List-Unsubscribe'], /^<https:\/\/rodrigonascimento\.dev\/conta#perfil>$/);
    assert.match(email({ pessoa: { email: 'x@exemplo.invalid', nome: null } }).text, /^Olá\.$/m);
});

test('544: o email tem o aspeto do sniper e abre bem nos programas de email', () => {
    const { html } = email();
    const css = fs.readFileSync(path.join(RAIZ, 'site/src/styles/site.css'), 'utf8');
    for (const cor of ['fundo-fundo', 'superficie', 'texto', 'secundario', 'marca', 'marca-botao', 'linha']) {
        const hex = new RegExp(`--${cor}: (#[0-9A-F]{6});`).exec(css)?.[1];
        assert.ok(hex && html.includes(hex), `a cor ${cor} do site (${hex}) não está no email`);
    }
    assert.match(html, /^<!DOCTYPE html>\n<html lang="pt-PT">/);
    assert.match(html, /<meta name="color-scheme" content="dark">/);
    assert.match(html, />sniper<\/a>/);
    assert.doesNotMatch(html, /<img|<script|<style|<link|url\(|var\(--/, 'nada de fora e nenhum estilo que os programas de email ignorem');
    assert.ok([...html.matchAll(/<table\b[^>]*>/g)].every(m => m[0].includes('role="presentation"')));
    assert.ok(Buffer.byteLength(html) < 90_000, 'o Gmail corta acima de 102 KB');
});

test('544: o nome e as notas entram no html escapados', () => {
    const e = email({ pessoa: { email: 'x@exemplo.invalid', nome: '<script>alert(1)</script>' } });
    assert.ok(!e.html.includes('<script>'));
    assert.ok(e.html.includes('&lt;nada&gt; &amp; &quot;tudo&quot;'));
    assert.ok(e.text.includes('<nada> & "tudo"'));
    assert.ok(!email({ notas: { ...N.lerNotas(TEXTO), titulo: '<i>x</i>' } }).html.includes('<i>'), 'o título, na página e no topo');
    assert.ok(!/[\r\n]/.test(email({ notas: { ...N.lerNotas(TEXTO), titulo: 'a\r\nBcc: x' } }).subject));
});

test('544: sem ficheiro de notas devolve null; a versão nunca vira um caminho', () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'r544-'));
    assert.equal(N.notasDaVersao(raiz, V), null);
    fs.mkdirSync(path.join(raiz, 'docs/notas'), { recursive: true });
    fs.writeFileSync(path.join(raiz, 'docs/notas', `${V}.md`), TEXTO);
    assert.equal(N.notasDaVersao(raiz, V)?.titulo, 'A caça às vagas');
    assert.throws(() => N.notasDaVersao(raiz, '../../segredo'), /versão/);
    fs.rmSync(raiz, { recursive: true, force: true });
});

test('544: todas as notas do repositório se leem, e não trazem conversa interna', () => {
    const pasta = path.join(RAIZ, 'docs/notas');
    const ficheiros = fs.readdirSync(pasta).filter(f => f !== 'LEIA-ME.md');
    assert.ok(ficheiros.length);
    for (const f of ficheiros) {
        assert.match(f, /^\d+\.\d+\.\d+(-beta\.\d+)?\.md$/);
        const texto = fs.readFileSync(path.join(pasta, f), 'utf8');
        N.lerNotas(texto);
        assert.doesNotMatch(texto, /\bD\d{3}\b|\bR\d{3}\b|mutante|\bronda\b/i, `${f}: é para quem usa o sniper`);
    }
});

test('544: o site chama-lhes notas', () => {
    assert.match(fs.readFileSync(path.join(RAIZ, 'site/src/pages/conta.astro'), 'utf8'), /name="avisos" value="sim"> Receber por email as notas das versões novas</);
    assert.match(fs.readFileSync(path.join(RAIZ, 'site/src/pages/privacidade.astro'), 'utf8'), /as notas das versões novas/);
});
