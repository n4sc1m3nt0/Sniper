const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

// R489 (D409): assinatura Ed25519 das releases, em Node puro (o Node está garantido desde a R487). O sha256 prova que o ficheiro chegou
// inteiro; a assinatura prova que veio de quem tem a chave privada. A privada é um segredo do dono; a pública embute-se no instalador.
const RAIZ = path.join(__dirname, '..');
const A = require(path.join(RAIZ, 'scripts', 'assinatura.js'));
const R = require(path.join(RAIZ, 'scripts', 'preparar-release.js'));
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'r489-'));
const CHANGELOG = '<!-- CHANGELOG_FINGERPRINT: x -->\n# Changelog\n\n## Round 12 — B (v2.0.12)\n\n- Feito.\n';

test('assinatura: gera um par Ed25519 em PEM, assina e verifica', () => {
    const { publicaPem, privadaPem } = A.gerarParDeChaves();
    assert.match(publicaPem, /^-----BEGIN PUBLIC KEY-----/);
    assert.match(privadaPem, /^-----BEGIN PRIVATE KEY-----/);
    const f = path.join(pasta(), 'zip');
    fs.writeFileSync(f, 'conteúdo da release');
    const sig = A.assinarFicheiro(f, privadaPem);
    assert.match(sig, /^[A-Za-z0-9+/]+=*$/); // base64
    assert.equal(A.verificarFicheiro(f, sig, publicaPem), true);
});

test('assinatura: um ficheiro adulterado não verifica (a garantia a sério)', () => {
    const { publicaPem, privadaPem } = A.gerarParDeChaves();
    const f = path.join(pasta(), 'zip');
    fs.writeFileSync(f, 'conteúdo da release');
    const sig = A.assinarFicheiro(f, privadaPem);
    fs.writeFileSync(f, 'conteúdo da release adulterado');
    assert.equal(A.verificarFicheiro(f, sig, publicaPem), false);
});

test('assinatura: outra chave pública não verifica', () => {
    const f = path.join(pasta(), 'zip');
    fs.writeFileSync(f, 'x');
    const sig = A.assinarFicheiro(f, A.gerarParDeChaves().privadaPem);
    assert.equal(A.verificarFicheiro(f, sig, A.gerarParDeChaves().publicaPem), false);
});

test('assinatura: lixo em vez de assinatura, ou chave ilegível, dá falso sem rebentar (falha fechado, D11)', () => {
    const { publicaPem } = A.gerarParDeChaves();
    const f = path.join(pasta(), 'zip');
    fs.writeFileSync(f, 'x');
    assert.equal(A.verificarFicheiro(f, 'não é base64 $$$', publicaPem), false);
    assert.equal(A.verificarFicheiro(f, '', publicaPem), false);
    assert.equal(A.verificarFicheiro(f, Buffer.from('curto').toString('base64'), publicaPem), false);
    assert.equal(A.verificarFicheiro(f, 'AAAA', 'não é uma chave'), false);
    assert.equal(A.verificarFicheiro(path.join(pasta(), 'nao-existe'), 'AAAA', publicaPem), false);
});

function raizFalsa() {
    const raiz = pasta();
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.0.12";\n');
    fs.writeFileSync(path.join(raiz, 'CHANGELOG.md'), CHANGELOG);
    return raiz;
}

test('prepararRelease com chave: escreve o .sig, o latest.json aponta-o, e a assinatura confere contra a pública', () => {
    const { publicaPem, privadaPem } = A.gerarParDeChaves();
    const raiz = raizFalsa();
    const saida = path.join(pasta(), 'out');
    const r = R.prepararRelease({ raiz, tag: 'v2.0.12', saida, chavePrivada: privadaPem, construirZip: d => fs.writeFileSync(d, 'zip de mentira') });
    assert.deepEqual(fs.readdirSync(saida).sort(), ['NOTAS.md', 'latest.json', 'sniper-v2.0.12.zip', 'sniper-v2.0.12.zip.sha256', 'sniper-v2.0.12.zip.sig']);
    const latest = JSON.parse(fs.readFileSync(path.join(saida, 'latest.json'), 'utf8'));
    assert.equal(latest.assinatura, 'sniper-v2.0.12.zip.sig');
    const sig = fs.readFileSync(path.join(saida, 'sniper-v2.0.12.zip.sig'), 'utf8').trim();
    assert.equal(A.verificarFicheiro(path.join(saida, 'sniper-v2.0.12.zip'), sig, publicaPem), true);
    assert.equal(r.assinatura, 'sniper-v2.0.12.zip.sig');
});

test('prepararRelease sem chave: nada muda (sem .sig, latest.json com os quatro campos)', () => {
    const raiz = raizFalsa();
    const saida = path.join(pasta(), 'out');
    R.prepararRelease({ raiz, tag: 'v2.0.12', saida, construirZip: d => fs.writeFileSync(d, 'zip de mentira') });
    assert.deepEqual(fs.readdirSync(saida).sort(), ['NOTAS.md', 'latest.json', 'sniper-v2.0.12.zip', 'sniper-v2.0.12.zip.sha256']);
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(saida, 'latest.json'), 'utf8'))).sort(), ['ficheiro', 'sha256', 'tamanho', 'versao']);
});

test('o documento de passagem existe e nomeia o essencial para a sessão nova', () => {
    const doc = fs.readFileSync(path.join(RAIZ, 'docs', 'DISTRIBUICAO-R2.md'), 'utf8');
    for (const termo of ['R2', 'Ed25519', 'instalar.sh', 'latest.json', 'CHAVE_PUBLICA', 'BASE_URL', 'wrangler']) {
        assert.match(doc, new RegExp(termo), `o documento devia falar de ${termo}`);
    }
});
