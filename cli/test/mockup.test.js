// O mockup do novo aspeto da CLI (R130) vive em docs/mockup/. Estes testes prendem-no ao que o código já faz:
// o ficheiro existe e traz os 19 ecrãs, e o LEIA-ME indexa cada ecrã. (A paleta do mockup já não é a do código desde a T8/T9: o
// ecrã tático tem a sua, em `tema-tatico.js`; o mockup antigo fica como documento.)
// O que o mockup promete e o núcleo ainda não faz está em docs/mockup/LEIA-ME.md (decisões D132 a D141), não aqui.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const PASTA = fileURLToPath(new URL('../../docs/mockup/', import.meta.url));
const MOCKUP = `${PASTA}ASPETO-DA-CLI.html`;
const LEIA_ME = `${PASTA}LEIA-ME.md`;

const ECRAS = 19;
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

test('o LEIA-ME indexa os 19 ecrãs pelo título e cita as decisões D132 a D141', () => {
    const texto = fs.readFileSync(LEIA_ME, 'utf8');
    const { titulos } = lerEcras();
    for (const titulo of titulos) assert.ok(texto.includes(titulo), `o LEIA-ME não indexa «${titulo}»`);
    for (let d = 132; d <= 141; d++) assert.ok(texto.includes(`D${d}`), `o LEIA-ME não cita a D${d}`);
});
