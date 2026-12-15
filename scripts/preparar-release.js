// C6.2 (R263, D199 caminho 2, D202): prepara os ficheiros de uma release a partir de uma tag `vX.Y.Z`. Não publica nada (publicar é do dono):
// confere a tag com `APP_VERSION` (version.mjs), constrói o zip com `git archive` (só o que o git segue na tag, na raiz do zip; R483, D404)
// e escreve na pasta de saída o zip, o `.sha256`, o `latest.json` (que o site da C6.3 serve) e as notas da versão (do CHANGELOG.md).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { assinarFicheiro } = require('./assinatura.js'); // R489 (D409): assinatura Ed25519, opcional (só quando se dá uma chave)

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

/** O que o site serve: sem datas nem endereços (a C6.3 resolve-os). `assinatura` só entra quando a release foi assinada (R489, D409). */
function latestJson({ versao, ficheiro, sha256, tamanho, assinatura }) {
    if (!VERSAO.test(versao)) throw new Error('versão inválida');
    if (!SHA256.test(sha256)) throw new Error('sha256 inválido');
    if (!Number.isInteger(tamanho) || tamanho <= 0) throw new Error('tamanho inválido');
    const json = { versao, ficheiro: nomeValido(ficheiro), sha256, tamanho };
    if (assinatura !== undefined) json.assinatura = nomeValido(assinatura);
    return json;
}

/** @param {string} raiz @param {string[]} args */
function git(raiz, args) {
    const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
    return { ok: !r.error && r.status === 0, saida: (r.stdout || '').trim(), erro: (r.stderr || (r.error && r.error.message) || '').trim() };
}

/**
 * O zip da release: os ficheiros que o git segue na tag, na raiz do zip. Nada da pasta de trabalho entra (configurações, registos,
 * credenciais, `node_modules/`), porque o `git archive` lê o commit, não o disco.
 * @param {string} raiz @param {string} destino @param {string} tag
 */
function construirZipDaTag(raiz, destino, tag) {
    const r = git(raiz, ['archive', '--format=zip', '-o', destino, `refs/tags/${tag}^{commit}`]);
    if (!r.ok) throw new Error(`git archive falhou: ${r.erro}`);
}

/**
 * O `version.mjs` e o `CHANGELOG.md` que se leem do disco têm de ser os da tag: o HEAD é o commit da tag, e os dois sem alterações.
 * @param {string} raiz @param {string} tag
 */
function conferirTagNoHead(raiz, tag) {
    const daTag = git(raiz, ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}^{commit}`]);
    if (!daTag.ok || !daTag.saida) throw new Error(`A tag ${tag} não existe neste repositório.`);
    const head = git(raiz, ['rev-parse', 'HEAD']);
    if (head.saida !== daTag.saida) throw new Error(`O HEAD não é o commit da tag ${tag}: faz checkout da tag antes de construir.`);
    const sujos = git(raiz, ['status', '--porcelain', '--', 'version.mjs', 'CHANGELOG.md']);
    if (!sujos.ok || sujos.saida) throw new Error(`O version.mjs ou o CHANGELOG.md têm alterações por gravar: ${sujos.saida || sujos.erro}`);
}

/**
 * @param {{ raiz?: string, tag: string, saida: string, chavePrivada?: string, construirZip?: (destino: string, raiz: string) => void }} p
 */
function prepararRelease({ raiz = path.join(__dirname, '..'), tag, saida, chavePrivada, construirZip = (destino, r) => { conferirTagNoHead(r, tag); construirZipDaTag(r, destino, tag); } }) {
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
        const assinatura = chavePrivada ? `${nome}.sig` : undefined;
        const json = latestJson({ versao, ficheiro: nome, sha256: hash, tamanho: fs.statSync(zip).size, assinatura });
        const sha = linhaSha256(hash, nome);
        fs.mkdirSync(saida, { recursive: true });
        fs.copyFileSync(zip, path.join(saida, nome));
        fs.writeFileSync(path.join(saida, `${nome}.sha256`), sha);
        if (chavePrivada) fs.writeFileSync(path.join(saida, nomeValido(assinatura)), `${assinarFicheiro(zip, chavePrivada)}\n`);
        fs.writeFileSync(path.join(saida, 'latest.json'), `${JSON.stringify(json, null, 2)}\n`);
        fs.writeFileSync(path.join(saida, 'NOTAS.md'), notas);
        return { versao, nome, sha256: hash, saida, assinatura };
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
    const chave = argumento(args, '--chave'); // caminho do PEM da chave privada; opcional — sem ela a release não é assinada
    if (!tag || !saida) { console.error('Uso: node scripts/preparar-release.js --tag vX.Y.Z --saida <pasta> [--chave <chave-privada.pem>]'); process.exit(2); }
    try {
        const r = prepararRelease({ tag, saida: path.resolve(saida), chavePrivada: chave ? fs.readFileSync(chave, 'utf8') : undefined });
        console.log(`Release v${r.versao} preparada em ${r.saida} (${r.nome}, sha256 ${r.sha256.slice(0, 12)}…${r.assinatura ? ', assinada' : ', sem assinatura'}). Nada foi publicado.`);
    } catch (err) { console.error(`[release] ${/** @type {Error} */ (err).message}`); process.exit(1); }
}

module.exports = { versaoDoApp, verificarTag, notasDaVersao, sha256DoFicheiro, linhaSha256, latestJson, prepararRelease, construirZipDaTag, conferirTagNoHead };
