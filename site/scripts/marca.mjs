// Os ícones e a imagem de partilha do sniper (R504; desde a R506, a pedido do dono, sem logo desenhado): o nome escreve-se em
// JetBrains Mono, e o ícone é um «s» rosa (a cor de marca da CLI) no fundo da CLI (cli/src/aspeto.js).
// Corre-se à mão quando mudam: `node scripts/marca.mjs` (dentro de site/). Escreve em public/ e os ficheiros vão para o git.
// Tudo é tirado com o Chromium do Playwright da raiz do projeto, com a fonte do site (os browsers não leem fontes dentro de um
// ícone SVG, por isso os ícones são PNG e ICO).
import { writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const publico = path.join(aqui, '..', 'public');
const FUNDO = '#191A1C';
const MARCA = '#F0386B';
const TEXTO = '#E6E6E8';

const fonte = readFileSync(path.join(aqui, '..', 'node_modules', '@fontsource-variable', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-wght-normal.woff2')).toString('base64');
const estiloDaFonte = `@font-face { font-family: JBM; src: url(data:font/woff2;base64,${fonte}) format('woff2'); font-weight: 100 800; }`;

const exigir = createRequire(path.join(aqui, '..', '..', 'package.json'));
const { chromium } = exigir('playwright');
const browser = await chromium.launch();

/** Uma página com o HTML dado, tirada em PNG. */
async function tirar(html, largura, altura, { transparente = false } = {}) {
    const pagina = await browser.newPage({ viewport: { width: largura, height: altura } });
    await pagina.setContent(`<html><head><style>${estiloDaFonte} html, body { margin: 0; background: transparent; }</style></head><body>${html}</body></html>`);
    await pagina.evaluate(() => document.fonts.ready);
    const imagem = await pagina.screenshot({ omitBackground: transparente, clip: { x: 0, y: 0, width: largura, height: altura } });
    await pagina.close();
    return imagem;
}

/** O ícone: um «s» rosa, centrado no fundo da CLI. Cantos redondos para o browser; direitos para o iPhone, que os arredonda. */
const icone = (lado, raio) => tirar(`<div style="width:${lado}px;height:${lado}px;border-radius:${raio}px;background:${FUNDO};display:grid;place-items:center;font-family:JBM;font-weight:800;color:${MARCA};font-size:${Math.round(lado * 1.05)}px;line-height:1"><span style="transform:translateY(-${(lado * 0.06).toFixed(2)}px)">s</span></div>`, lado, lado, { transparente: true });

writeFileSync(path.join(publico, 'apple-touch-icon.png'), await icone(180, 0));
const tamanhos = [16, 32, 48];
const imagens = [];
for (const lado of tamanhos) imagens.push(await icone(lado, Math.round(lado * 0.2)));

// ICO com PNG lá dentro (o formato aceita-o desde o Windows Vista; todos os browsers o leem).
const cabeca = Buffer.alloc(6 + 16 * imagens.length);
cabeca.writeUInt16LE(0, 0); cabeca.writeUInt16LE(1, 2); cabeca.writeUInt16LE(imagens.length, 4);
let deslocamento = cabeca.length;
imagens.forEach((imagem, i) => {
    const e = 6 + 16 * i;
    cabeca.writeUInt8(tamanhos[i], e); cabeca.writeUInt8(tamanhos[i], e + 1);
    cabeca.writeUInt16LE(1, e + 4); cabeca.writeUInt16LE(32, e + 6);
    cabeca.writeUInt32LE(imagem.length, e + 8); cabeca.writeUInt32LE(deslocamento, e + 12);
    deslocamento += imagem.length;
});
writeFileSync(path.join(publico, 'favicon.ico'), Buffer.concat([cabeca, ...imagens]));

// A imagem de partilha (1200×630, o tamanho que o WhatsApp, o Instagram e os outros esperam): o nome, a frase do início e o endereço.
writeFileSync(path.join(publico, 'partilha.png'), await tirar(`<style>
body { width: 1200px; height: 630px; background: ${FUNDO} !important; color: ${TEXTO}; font-family: JBM; position: relative; overflow: hidden; }
.a, .b { position: absolute; border-radius: 50%; filter: blur(90px); }
.a { width: 520px; height: 520px; left: -140px; top: -220px; background: ${MARCA}; opacity: .55; }
.b { width: 460px; height: 460px; right: -120px; bottom: -240px; background: #FF8A3D; opacity: .4; }
.grelha { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px); background-size: 48px 48px; }
.dentro { position: absolute; left: 90px; right: 90px; top: 96px; }
.nome { font-size: 92px; font-weight: 800; letter-spacing: -.03em; line-height: 1; }
h1 { font-size: 54px; line-height: 1.15; font-weight: 800; letter-spacing: -.02em; margin: 60px 0 0; max-width: 980px; }
h1 span { background: linear-gradient(100deg, ${MARCA}, #FF5E57 45%, #FF8A3D); -webkit-background-clip: text; background-clip: text; color: transparent; }
.url { position: absolute; left: 90px; bottom: 64px; font-size: 26px; color: #9a9ba0; }
</style><i class="a"></i><i class="b"></i><div class="grelha"></div>
<div class="dentro"><div class="nome">sniper</div><h1>As melhores turmas esgotam em segundos. <span>O sniper chega lá primeiro.</span></h1></div>
<div class="url">rodrigonascimento.dev</div>`, 1200, 630));

await browser.close();
console.log('Escritos: apple-touch-icon.png, favicon.ico, partilha.png');
