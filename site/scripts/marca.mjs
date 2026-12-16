// O logo do Sniper (R504): uma só fonte para todos os ficheiros da marca. As letras são desenhadas aqui (não vêm de uma fonte):
// pesadas, em itálico, com os cantos cortados; o traço do N e o I (uma bala) levam o gradiente da marca.
// Corre-se à mão quando o logo muda: `node scripts/marca.mjs` (dentro de site/). Escreve em public/ e os ficheiros vão para o git.
// Os PNG e o ICO são tirados ao SVG com o Chromium do Playwright da raiz do projeto.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const publico = path.join(aqui, '..', 'public');
const CLARO = '#E6E6E8';
const ESCURO = '#191A1C';

// Letras numa grelha de altura 60 e traço 14.
const L = {
    S: 'M48 0H8L0 8V30L7 37H34V46H0V60H40L48 52V30L41 23H14V14H48Z',
    Nh: 'M0 60V0H14V60Z M34 60V0H48V60Z',
    Nd: 'M14 0L34 32V60L14 28Z',
    I: 'M0 60V20Q0 5 7 0Q14 5 14 20V60Z',
    P: 'M0 60V0H40L48 8V30L40 38H14V60Z M14 14V24H34V14Z',
    E: 'M0 0H48V14H14V23H40V37H14V46H48V60H0Z',
    R: 'M0 60V0H40L48 8V27L42 33L50 60H35L29 38H14V60Z M14 14V24H34V14Z'
};
const INCLINA = Math.tan(12 * Math.PI / 180) * 60; // quanto o itálico desloca a base para a esquerda (12,75)
const gradiente = '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="60" y2="60"><stop offset="0" stop-color="#F0386B"/><stop offset=".5" stop-color="#FF5E57"/><stop offset="1" stop-color="#FF8A3D"/></linearGradient>';
const letra = (d, x, cor) => `<path transform="translate(${x} 0)" fill="${cor}" fill-rule="evenodd" d="${d}"/>`;

function palavra(cor) {
    const largura = Math.ceil(316 + INCLINA);
    const letras = [
        letra(L.S, 0, cor), letra(L.Nh, 60, cor), letra(L.Nd, 60, 'url(#g)'), letra(L.I, 120, 'url(#g)'),
        letra(L.P, 146, cor), letra(L.E, 206, cor), letra(L.R, 266, cor)
    ].join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} 60" width="${largura}" height="60" role="img" aria-label="Sniper"><defs>${gradiente}</defs><g transform="translate(${INCLINA.toFixed(2)} 0) skewX(-12)">${letras}</g></svg>`;
}

// O símbolo: o S e a bala, centrados num quadrado escuro (cantos redondos para o site; direitos para o iPhone, que os arredonda).
function simbolo(raio) {
    const escala = 0.6;
    const largura = (70 + INCLINA) * escala;
    const x = (64 - largura) / 2 + INCLINA * escala;
    const y = (64 - 60 * escala) / 2;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><defs>${gradiente}</defs><rect width="64" height="64" rx="${raio}" fill="${ESCURO}"/><g transform="translate(${x.toFixed(2)} ${y}) scale(${escala}) skewX(-12)">${letra(L.S, 0, CLARO)}${letra(L.I, 56, 'url(#g)')}</g></svg>`;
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
console.log('Escritos:', [...Object.keys(ficheiros), 'apple-touch-icon.png', 'favicon.ico'].join(', '));
