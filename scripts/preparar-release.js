// C6.2 (R263, D199 caminho 2, D202): prepara os ficheiros de uma release a partir de uma tag `vX.Y.Z`. Não publica nada (publicar é do dono):
// confere a tag com `APP_VERSION` (version.mjs), constrói o zip e verifica-o com o `chicla` (make-delivery e verify-delivery, a mesma verificação
// da entrega), e escreve na pasta de saída o zip, o `.sha256`, o `latest.json` (que o site da C6.3 serve) e as notas da versão (do CHANGELOG.md).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { comandoChicla } = require('../src/processos');

const VERSAO = /^\d+\.\d+\.\d+(?:-beta\.\d+)?$/; // R479 (D400): a beta é `2.1.0-beta.N`, N a ronda
const SHA256 = /^[0-9a-f]{64}$/;
const NOME = /^[A-Za-z0-9._-]+$/;
const escapar = texto => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** @param {string} raiz */
function versaoDoApp(raiz) {
    const m = /export const APP_VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(raiz, 'version.mjs'), 'utf8'));
    if (!m || !VERSAO.test(m[1])) throw new Error('APP_VERSION ilegível em version.mjs');
    return m[1];
}

/** A tag é `v` + a versão exata de APP_VERSION; nada mais passa (sem prefixos, sufixos nem caminhos). */
function verificarTag(tag, versao) {
    if (typeof tag !== 'string' || tag !== `v${versao}`) throw new Error(`A tag (${typeof tag === 'string' ? tag : 'em falta'}) não é v${versao}, a APP_VERSION de version.mjs.`);
    return versao;
}

/** A secção do CHANGELOG cujo título acaba em «(vX.Y.Z)», até ao título seguinte. Menções soltas no corpo não contam. */
function notasDaVersao(changelog, versao) {
    const titulo = new RegExp(`^## .*\\(v${escapar(versao)}\\)[ \\t]*$`, 'm').exec(changelog);
    if (!titulo) throw new Error(`O CHANGELOG.md não tem a secção da v${versao}.`);
    const resto = changelog.slice(titulo.index);
    const seguinte = /^## /m.exec(resto.slice(titulo[0].length));
    return (seguinte ? resto.slice(0, titulo[0].length + seguinte.index) : resto).trimEnd() + '\n';
}

const sha256DoFicheiro = caminho => crypto.createHash('sha256').update(fs.readFileSync(caminho)).digest('hex');

function nomeValido(nome) {
    if (typeof nome !== 'string' || !NOME.test(nome) || nome.startsWith('.')) throw new Error(`Nome de ficheiro inválido: ${String(nome).slice(0, 80)}`);
    return nome;
}

/** O formato do `sha256sum -c`: «hash␣␣nome». */
function linhaSha256(hash, nome) {
    if (!SHA256.test(hash)) throw new Error('sha256 inválido');
    return `${hash}  ${nomeValido(nome)}\n`;
}

/** O que o site serve: sem datas nem endereços (a C6.3 resolve-os). */
function latestJson({ versao, ficheiro, sha256, tamanho }) {
    if (!VERSAO.test(versao)) throw new Error('versão inválida');
    if (!SHA256.test(sha256)) throw new Error('sha256 inválido');
    if (!Number.isInteger(tamanho) || tamanho <= 0) throw new Error('tamanho inválido');
    return { versao, ficheiro: nomeValido(ficheiro), sha256, tamanho };
}

/** O zip como a entrega: `chicla make-delivery` e, de fora, `chicla verify-delivery`. */
function construirZipComChicla(raiz, destino) {
    const chicla = comandoChicla(raiz);
    for (const comando of ['make-delivery', 'verify-delivery']) {
        const r = spawnSync(chicla.comando, [...chicla.args, comando, destino], { cwd: raiz, stdio: 'inherit' });
        if (r.error || r.status !== 0) throw new Error(`chicla ${comando} falhou`);
    }
}

/**
 * @param {{ raiz?: string, tag: string, saida: string, construirZip?: (destino: string, raiz: string) => void }} p
 */
function prepararRelease({ raiz = path.join(__dirname, '..'), tag, saida, construirZip = (destino, r) => construirZipComChicla(r, destino) }) {
    const versao = verificarTag(tag, versaoDoApp(raiz));
    const notas = notasDaVersao(fs.readFileSync(path.join(raiz, 'CHANGELOG.md'), 'utf8'), versao);
    if (fs.existsSync(saida) && fs.readdirSync(saida).length) throw new Error('A pasta de saída já tem ficheiros: não se sobrepõe uma release.');
    const nome = `sniper-v${versao}.zip`;
    const trabalho = fs.mkdtempSync(path.join(os.tmpdir(), 'release-zip-'));
    try {
        const zip = path.join(trabalho, nome);
        construirZip(zip, raiz);
        if (!fs.existsSync(zip) || fs.statSync(zip).size === 0) throw new Error('O zip não foi construído (ou está vazio).');
        const hash = sha256DoFicheiro(zip);
        const json = latestJson({ versao, ficheiro: nome, sha256: hash, tamanho: fs.statSync(zip).size });
        const sha = linhaSha256(hash, nome);
        fs.mkdirSync(saida, { recursive: true });
        fs.copyFileSync(zip, path.join(saida, nome));
        fs.writeFileSync(path.join(saida, `${nome}.sha256`), sha);
        fs.writeFileSync(path.join(saida, 'latest.json'), `${JSON.stringify(json, null, 2)}\n`);
        fs.writeFileSync(path.join(saida, 'NOTAS.md'), notas);
        return { versao, nome, sha256: hash, saida };
    } finally { fs.rmSync(trabalho, { recursive: true, force: true }); }
}

function argumento(args, nome) {
    const i = args.indexOf(nome);
    return i >= 0 ? args[i + 1] : undefined;
}

if (require.main === module) {
    const args = process.argv.slice(2);
    const tag = argumento(args, '--tag');
    const saida = argumento(args, '--saida');
    if (!tag || !saida) { console.error('Uso: node scripts/preparar-release.js --tag vX.Y.Z --saida <pasta>'); process.exit(2); }
    try {
        const r = prepararRelease({ tag, saida: path.resolve(saida) });
        console.log(`Release v${r.versao} preparada em ${r.saida} (${r.nome}, sha256 ${r.sha256.slice(0, 12)}…). Nada foi publicado.`);
    } catch (err) { console.error(`[release] ${/** @type {Error} */ (err).message}`); process.exit(1); }
}

module.exports = { versaoDoApp, verificarTag, notasDaVersao, sha256DoFicheiro, linhaSha256, latestJson, prepararRelease };
