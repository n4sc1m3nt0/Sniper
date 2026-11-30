// O mockup do novo aspeto da CLI (R130) vive em docs/mockup/. Estes testes prendem-no ao que o código já faz:
// o ficheiro existe e traz os 19 ecrãs, a paleta escura dos ecrãs é a de `tema.js`, e o LEIA-ME indexa cada ecrã.
// O que o mockup promete e o núcleo ainda não faz está em docs/mockup/LEIA-ME.md (decisões D132 a D141), não aqui.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const { criarTema } = await import('../src/tema.js');

const PASTA = fileURLToPath(new URL('../../docs/mockup/', import.meta.url));
const MOCKUP = `${PASTA}ASPETO-DA-CLI.html`;
const LEIA_ME = `${PASTA}LEIA-ME.md`;

const ECRAS = 19;
const ECRA_CLARO = 'Estado, uma incerta, gravação real (claro)';
// variável do mockup → papel de cor de `tema.js`
const PAPEL_DA_VARIAVEL = { i: 'identidade', d: 'destaque', k: 'dados', s: 'sucesso', a: 'aviso', e: 'erro', m: 'secundario' };
// variável de fundo do mockup → fundo de `tema.js` (R136)
const FUNDO_DA_VARIAVEL = { ln: 'linha', sel: 'selecao', cb: 'blocoConsola', vb: 'faixaSucesso', wb: 'faixaAviso', rb: 'faixaErro', ib: 'faixaInfo' };

/** @param {string} html @param {string} tipo */
function blocoDoBundle(html, tipo) {
    const achado = new RegExp(`<script type="__bundler/${tipo}">\\s*([\\s\\S]*?)\\s*</script>`).exec(html);
    assert.ok(achado, `falta o bloco ${tipo} no mockup`);
    return JSON.parse(achado[1]);
}

function lerEcras() {
    const html = fs.readFileSync(MOCKUP, 'utf8');
    const manifesto = blocoDoBundle(html, 'manifest');
    const ordem = blocoDoBundle(html, 'page_order');
    const quadro = blocoDoBundle(html, 'template');
    const titulos = [...quadro.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m => m[1]);
    const ecras = ordem.map(id => {
        const entrada = manifesto[id];
        assert.ok(entrada, `o ecrã ${id} não está no manifesto`);
        const bruto = Buffer.from(entrada.data, 'base64');
        const interior = (entrada.compressed ? zlib.gunzipSync(bruto) : bruto).toString('utf8');
        return blocoDoBundle(interior, 'template');
    });
    return { titulos, ecras };
}

/** As cores `--x:#rrggbb` da caixa do terminal (`.t{…}`) de um ecrã. */
function coresDoEcra(html) {
    const caixa = /\.t\{([^}]*)\}/.exec(html);
    assert.ok(caixa, 'falta a caixa .t do terminal');
    return Object.fromEntries([...caixa[1].matchAll(/--(\w+):(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2].toUpperCase()]));
}

test('o mockup está no repo e traz os 19 ecrãs, cada um com o seu título', () => {
    const { titulos, ecras } = lerEcras();
    assert.equal(ecras.length, ECRAS);
    assert.equal(titulos.length, ECRAS);
    for (const html of ecras) assert.match(html, /<div class="t"/, 'cada ecrã tem a caixa do terminal');
});

test('a paleta escura de todos os ecrãs escuros é a de tema.js, papel a papel', () => {
    const tema = criarTema({ profundidade: 24, tema: 'escuro' });
    const { titulos, ecras } = lerEcras();
    let escuros = 0;
    ecras.forEach((html, i) => {
        if (titulos[i].includes(ECRA_CLARO)) return;
        escuros++;
        const cores = coresDoEcra(html);
        for (const [variavel, papel] of Object.entries(PAPEL_DA_VARIAVEL)) {
            assert.equal(cores[variavel], tema[papel].toUpperCase(), `${titulos[i]}: --${variavel} deve ser ${papel}`);
        }
    });
    assert.equal(escuros, ECRAS - 1);
});

test('o único ecrã claro traz os mesmos tons de tema.js: os sete papéis e os fundos que o ecrã usa (R136)', () => {
    const claro = criarTema({ profundidade: 24, tema: 'claro' });
    const { titulos, ecras } = lerEcras();
    const indice = titulos.findIndex(t => t.includes(ECRA_CLARO));
    assert.ok(indice >= 0, 'falta o ecrã claro');
    const cores = coresDoEcra(ecras[indice]);
    for (const [variavel, papel] of Object.entries(PAPEL_DA_VARIAVEL)) {
        assert.equal(cores[variavel], claro[papel].toUpperCase(), `claro: --${variavel} deve ser ${papel}`);
    }
    for (const [variavel, fundo] of Object.entries(FUNDO_DA_VARIAVEL)) {
        if (cores[variavel] === undefined) continue;
        assert.equal(cores[variavel], claro[fundo].toUpperCase(), `claro: --${variavel} deve ser ${fundo}`);
    }
});

test('os fundos de realce dos ecrãs escuros são os de tema.js, em todos os ecrãs que os usam (R136)', () => {
    const escuro = criarTema({ profundidade: 24, tema: 'escuro' });
    const { titulos, ecras } = lerEcras();
    const vistos = new Set();
    ecras.forEach((html, i) => {
        if (titulos[i].includes(ECRA_CLARO)) return;
        const cores = coresDoEcra(html);
        for (const [variavel, fundo] of Object.entries(FUNDO_DA_VARIAVEL)) {
            if (cores[variavel] === undefined) continue;
            vistos.add(variavel);
            assert.equal(cores[variavel], escuro[fundo].toUpperCase(), `${titulos[i]}: --${variavel} deve ser ${fundo}`);
        }
    });
    assert.ok(vistos.size >= 5, `os ecrãs deviam usar pelo menos cinco fundos, usam ${[...vistos]}`);
});

test('o LEIA-ME indexa os 19 ecrãs pelo título e cita as decisões D132 a D141', () => {
    const texto = fs.readFileSync(LEIA_ME, 'utf8');
    const { titulos } = lerEcras();
    for (const titulo of titulos) assert.ok(texto.includes(titulo), `o LEIA-ME não indexa «${titulo}»`);
    for (let d = 132; d <= 141; d++) assert.ok(texto.includes(`D${d}`), `o LEIA-ME não cita a D${d}`);
});
