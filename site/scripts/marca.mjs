// O logo do sniper (R504; em minúsculas desde a R505, a pedido do dono): uma só fonte para todos os ficheiros da marca. As letras
// são desenhadas aqui (não vêm de uma fonte): pesadas, em itálico, com os cantos cortados; o i é uma bala no gradiente da marca.
// Corre-se à mão quando o logo muda: `node scripts/marca.mjs` (dentro de site/). Escreve em public/ e os ficheiros vão para o git.
// Os PNG e o ICO são tirados ao SVG com o Chromium do Playwright da raiz do projeto.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const publico = path.join(aqui, '..', 'public');
const CLARO = '#E6E6E8';
const ESCURO = '#191A1C';

// Minúsculas: altura x de 44 (y de 0 a 44), a perna do p desce até 60 e a ponta da bala sobe até -18. Traço de 12.
// Cada letra: o desenho e a caixa [x0, x1, y0, y1] antes do itálico.
const L = {
    s: { d: 'M40 0H7L0 7V22L6 27H28V32H0V44H34L40 38V22L34 17H12V12H40Z', caixa: [0, 40, 0, 44] },
    n: { d: 'M0 44V0H32L40 8V44H28V12H12V44Z', caixa: [0, 40, 0, 44] },
    i: { d: 'M0 44V-2Q0 -14 6 -18Q12 -14 12 -2V44Z', caixa: [0, 12, -18, 44] },
    p: { d: 'M0 60V0H32L40 8V36L32 44H12V60Z M12 12V32H28V12Z', caixa: [0, 40, 0, 60] },
    e: { d: 'M8 0H32L40 8V26H12V32H40V44H8L0 36V8Z M12 10V17H28V10Z', caixa: [0, 40, 0, 44] },
    r: { d: 'M0 44V0H34L40 6V18H28V12H12V44Z', caixa: [0, 40, 0, 44] }
};
const T = Math.tan(12 * Math.PI / 180); // o itálico: x' = x - T·y
const gradiente = '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="-18" x2="44" y2="44"><stop offset="0" stop-color="#F0386B"/><stop offset=".5" stop-color="#FF5E57"/><stop offset="1" stop-color="#FF8A3D"/></linearGradient>';

/** As letras postas em fila, a caixa delas depois do itálico e o SVG do grupo. @param {[string, number][]} fila @param {string} cor */
function compor(fila, cor) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const caminhos = fila.map(([nome, x]) => {
        const { d, caixa: [a, b, c, e] } = L[nome];
        for (const [px, py] of [[a, c], [b, c], [a, e], [b, e]]) { x0 = Math.min(x0, x + px - T * py); x1 = Math.max(x1, x + px - T * py); }
        y0 = Math.min(y0, c); y1 = Math.max(y1, e);
        return `<path transform="translate(${x} 0)" fill="${nome === 'i' ? 'url(#g)' : cor}" fill-rule="evenodd" d="${d}"/>`;
    }).join('');
    return { x0, x1, y0, y1, grupo: `<g transform="skewX(-12)">${caminhos}</g>` };
}

const FILA = [['s', 0], ['n', 50], ['i', 100], ['p', 122], ['e', 172], ['r', 222]];
function palavra(cor) {
    const { x0, x1, y0, y1, grupo } = compor(FILA, cor);
    const l = (x1 - x0).toFixed(2), a = y1 - y0;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(2)} ${y0} ${l} ${a}" width="${l}" height="${a}" role="img" aria-label="sniper"><defs>${gradiente}</defs>${grupo}</svg>`;
}

// O símbolo: o s e a bala, centrados num quadrado escuro (cantos redondos para o site; direitos para o iPhone, que os arredonda).
function simbolo(raio) {
    const { x0, x1, y0, y1, grupo } = compor([['s', 0], ['i', 50]], CLARO);
    const escala = 40 / Math.max(x1 - x0, y1 - y0);
    const x = 32 - escala * (x0 + x1) / 2, y = 32 - escala * (y0 + y1) / 2;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><defs>${gradiente}</defs><rect width="64" height="64" rx="${raio}" fill="${ESCURO}"/><g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${escala.toFixed(4)})">${grupo}</g></svg>`;
}

mkdirSync(path.join(publico, 'marca'), { recursive: true });
const ficheiros = {
    'marca/logo.svg': palavra(CLARO),
    'marca/logo-escuro.svg': palavra(ESCURO),
    'marca/simbolo.svg': simbolo(14),
    'icone.svg': simbolo(14)
};
for (const [nome, svg] of Object.entries(ficheiros)) writeFileSync(path.join(publico, nome), svg + '\n');

// PNG e ICO a partir do SVG.
const exigir = createRequire(path.join(aqui, '..', '..', 'package.json'));
const { chromium } = exigir('playwright');
const browser = await chromium.launch();
async function png(svg, lado) {
    const pagina = await browser.newPage({ viewport: { width: lado, height: lado } });
    await pagina.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('width="64" height="64"', `width="${lado}" height="${lado}"`)}</body></html>`);
    const imagem = await pagina.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: lado, height: lado } });
    await pagina.close();
    return imagem;
}
writeFileSync(path.join(publico, 'apple-touch-icon.png'), await png(simbolo(0), 180));
const tamanhos = [16, 32, 48];
const imagens = [];
for (const lado of tamanhos) imagens.push(await png(simbolo(14), lado));

// A imagem de partilha (1200×630, o tamanho que o WhatsApp, o Instagram e os outros esperam): o logo, a frase do início e o endereço.
const fonte = readFileSync(path.join(aqui, '..', 'node_modules', '@fontsource-variable', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-wght-normal.woff2')).toString('base64');
const partilha = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await partilha.setContent(`<html><head><style>
@font-face { font-family: JBM; src: url(data:font/woff2;base64,${fonte}) format('woff2'); font-weight: 100 800; }
body { margin: 0; width: 1200px; height: 630px; background: ${ESCURO}; color: ${CLARO}; font-family: JBM; position: relative; overflow: hidden; }
.a, .b { position: absolute; border-radius: 50%; filter: blur(90px); opacity: .55; }
.a { width: 520px; height: 520px; left: -140px; top: -220px; background: #F0386B; }
.b { width: 460px; height: 460px; right: -120px; bottom: -240px; background: #FF8A3D; opacity: .4; }
.grelha { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px); background-size: 48px 48px; }
.dentro { position: absolute; left: 90px; right: 90px; top: 110px; }
.logo svg { width: 420px; height: auto; display: block; }
h1 { font-size: 54px; line-height: 1.15; font-weight: 800; letter-spacing: -.02em; margin: 56px 0 0; max-width: 980px; }
h1 span { background: linear-gradient(100deg, #F0386B, #FF5E57 45%, #FF8A3D); -webkit-background-clip: text; background-clip: text; color: transparent; }
.url { position: absolute; left: 90px; bottom: 64px; font-size: 26px; color: #9a9ba0; }
</style></head><body><i class="a"></i><i class="b"></i><div class="grelha"></div>
<div class="dentro"><div class="logo">${palavra(CLARO)}</div><h1>As melhores turmas esgotam em segundos. <span>O sniper chega lá primeiro.</span></h1></div>
<div class="url">rodrigonascimento.dev</div></body></html>`);
await partilha.evaluate(() => document.fonts.ready);
writeFileSync(path.join(publico, 'partilha.png'), await partilha.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } }));
await browser.close();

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
console.log('Escritos:', [...Object.keys(ficheiros), 'apple-touch-icon.png', 'favicon.ico', 'partilha.png'].join(', '));
