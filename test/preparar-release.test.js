const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

// R263 (C6.2, D199 caminho 2, D202): a release por tag. O que se pode garantir sem o GitHub: a tag vem de APP_VERSION, as notas vêm do
// CHANGELOG, o .sha256 e o latest.json descrevem o zip que lá está, e o fluxo nunca publica (publicar é do dono).
const RAIZ = path.join(__dirname, '..');
const alvo = path.join(RAIZ, 'scripts', 'preparar-release.js');
const existe = fs.existsSync(alvo);
const R = existe ? require(alvo) : {};
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'release-'));

const CHANGELOG = `<!-- CHANGELOG_FINGERPRINT: x -->
# Changelog

## Round 12 — B: segunda (v2.0.12)

- **Feito:** a segunda.
- Mais uma linha com (v2.0.11) no meio.
- Corrige o que ficou na (v2.0.11)

## Round 11 — A: primeira (v2.0.11)

- **Feito:** a primeira.
`;

test('o script existe e exporta as peças', () => {
    assert.ok(existe, 'scripts/preparar-release.js em falta');
    for (const nome of ['versaoDoApp', 'verificarTag', 'notasDaVersao', 'sha256DoFicheiro', 'linhaSha256', 'latestJson', 'prepararRelease']) assert.equal(typeof R[nome], 'function', nome);
});

test('versaoDoApp lê APP_VERSION do version.mjs e bate com a ronda do CHANGELOG', () => {
    const v = R.versaoDoApp(RAIZ);
    assert.match(v, /^\d+\.\d+\.\d+(?:-beta\.\d+)?$/); // R479 (D400)
    assert.match(fs.readFileSync(path.join(RAIZ, 'CHANGELOG.md'), 'utf8'), new RegExp(`\\(v${v.replaceAll('.', '\\.')}\\)`));
});

test('verificarTag: só `v` + a versão exata de APP_VERSION', () => {
    assert.equal(R.verificarTag('v2.0.262', '2.0.262'), '2.0.262');
    for (const mal of ['2.0.262', 'v2.0.261', 'v2.0.262-rc1', 'v2.0.2620', 'refs/tags/v2.0.262', 'v2.0.262/../x', '', undefined, 'V2.0.262'])
        assert.throws(() => R.verificarTag(/** @type {any} */ (mal), '2.0.262'), /tag/i, String(mal));
});

test('notasDaVersao: só a secção da versão, sem entrar na seguinte nem apanhar menções soltas', () => {
    const n12 = R.notasDaVersao(CHANGELOG, '2.0.12');
    assert.match(n12, /a segunda/);
    assert.match(n12, /v2\.0\.11\) no meio/);
    assert.doesNotMatch(n12, /a primeira/);
    const n11 = R.notasDaVersao(CHANGELOG, '2.0.11');
    assert.match(n11, /a primeira/);
    assert.doesNotMatch(n11, /a segunda/);
    assert.throws(() => R.notasDaVersao(CHANGELOG, '2.0.99'), /CHANGELOG/);
});

test('notasDaVersao com o CHANGELOG verdadeiro: a versão atual tem notas', () => {
    const v = R.versaoDoApp(RAIZ);
    const notas = R.notasDaVersao(fs.readFileSync(path.join(RAIZ, 'CHANGELOG.md'), 'utf8'), v);
    assert.ok(notas.trim().length > 40);
});

test('sha256DoFicheiro e linhaSha256 (formato do sha256sum: «hash␣␣nome»)', () => {
    const dir = pasta();
    const f = path.join(dir, 'a.zip');
    fs.writeFileSync(f, 'conteudo');
    const esperado = crypto.createHash('sha256').update('conteudo').digest('hex');
    assert.equal(R.sha256DoFicheiro(f), esperado);
    assert.equal(R.linhaSha256(esperado, 'a.zip'), `${esperado}  a.zip\n`);
    assert.throws(() => R.linhaSha256('abc', 'a.zip'), /sha256/i);
    assert.throws(() => R.linhaSha256(esperado, '../a.zip'), /nome/i);
});

test('latestJson: versão, ficheiro, sha256 e tamanho; nada de datas, URLs nem caminhos da máquina', () => {
    const h = 'a'.repeat(64);
    assert.deepEqual(R.latestJson({ versao: '2.0.262', ficheiro: 'sniper-v2.0.262.zip', sha256: h, tamanho: 5 }), { versao: '2.0.262', ficheiro: 'sniper-v2.0.262.zip', sha256: h, tamanho: 5 });
    assert.throws(() => R.latestJson({ versao: '2.0.262', ficheiro: 'sniper-v2.0.262.zip', sha256: 'x', tamanho: 5 }), /sha256/i);
    assert.throws(() => R.latestJson({ versao: '2.0.262', ficheiro: '/tmp/a.zip', sha256: h, tamanho: 5 }), /nome/i);
    assert.throws(() => R.latestJson({ versao: '2.0.262', ficheiro: 'a.zip', sha256: h, tamanho: 0 }), /tamanho/i);
});

test('prepararRelease: tag errada não constrói nada; tag certa escreve zip, .sha256, latest.json e NOTAS.md coerentes', () => {
    const raiz = pasta();
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.0.12";\n');
    fs.writeFileSync(path.join(raiz, 'CHANGELOG.md'), CHANGELOG);
    const saida = path.join(pasta(), 'out');
    let construidos = 0;
    const construirZip = (destino) => { construidos++; fs.writeFileSync(destino, 'zip de mentira'); };
    assert.throws(() => R.prepararRelease({ raiz, tag: 'v2.0.11', saida, construirZip }), /tag/i);
    assert.equal(construidos, 0, 'com a tag errada não se constrói');
    assert.equal(fs.existsSync(saida), false, 'nem se cria a pasta de saída');
    const r = R.prepararRelease({ raiz, tag: 'v2.0.12', saida, construirZip });
    assert.equal(construidos, 1);
    assert.deepEqual(fs.readdirSync(saida).sort(), ['NOTAS.md', 'latest.json', 'sniper-v2.0.12.zip', 'sniper-v2.0.12.zip.sha256']);
    const hash = crypto.createHash('sha256').update('zip de mentira').digest('hex');
    assert.equal(fs.readFileSync(path.join(saida, 'sniper-v2.0.12.zip.sha256'), 'utf8'), `${hash}  sniper-v2.0.12.zip\n`);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(saida, 'latest.json'), 'utf8')), { versao: '2.0.12', ficheiro: 'sniper-v2.0.12.zip', sha256: hash, tamanho: 'zip de mentira'.length });
    assert.match(fs.readFileSync(path.join(saida, 'NOTAS.md'), 'utf8'), /a segunda/);
    assert.equal(r.versao, '2.0.12');
});

test('prepararRelease: um zip que não se construiu (ou vazio) não deixa release a meio', () => {
    const raiz = pasta();
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.0.12";\n');
    fs.writeFileSync(path.join(raiz, 'CHANGELOG.md'), CHANGELOG);
    const saida = path.join(pasta(), 'out');
    assert.throws(() => R.prepararRelease({ raiz, tag: 'v2.0.12', saida, construirZip: () => {} }), /zip/i);
    assert.throws(() => R.prepararRelease({ raiz, tag: 'v2.0.12', saida, construirZip: d => fs.writeFileSync(d, '') }), /zip/i);
    assert.deepEqual(fs.existsSync(saida) ? fs.readdirSync(saida) : [], [], 'nada escrito');
});

// ---------- o workflow ----------
const WF = path.join(RAIZ, '.github', 'workflows', 'release.yml');
const wf = fs.existsSync(WF) ? fs.readFileSync(WF, 'utf8') : '';
const wfLimpo = wf.split('\n').filter(l => !/^\s*#/.test(l)).join('\n');

test('release.yml: só em tags vX.Y.Z, sem poder escrever no repositório nem publicar (publicar é do dono)', () => {
    assert.ok(wf, '.github/workflows/release.yml em falta');
    assert.match(wfLimpo, /^on:\s*\n\s+push:\s*\n\s+tags:\s*\n\s+- ['"]v\*\.\*\.\*['"]/m);
    assert.doesNotMatch(wfLimpo, /^\s+branches:/m);
    assert.doesNotMatch(wfLimpo, /pull_request|workflow_dispatch/);
    assert.match(wfLimpo, /permissions:\s*\n\s+contents:\s*read/);
    assert.doesNotMatch(wfLimpo, /contents:\s*write|gh release|softprops|create-release|action-gh-release/i);
    assert.doesNotMatch(wfLimpo, /secrets\./i);
    assert.match(wfLimpo, /DRY_RUN:\s*['"]?true['"]?/);
    assert.doesNotMatch(wfLimpo, /\b(inscrever|agendar|inscrever-agora)\b/);
});

test('release.yml: instala, corre o check e só depois prepara a release com a tag, e guarda o resultado como artefacto', () => {
    const i = s => wfLimpo.indexOf(s);
    assert.ok(i('npm ci') >= 0 && i('npm ci') < i('npm run check') && i('npm run check') < i('preparar-release'), 'ordem: instalar, check, preparar');
    assert.match(wfLimpo, /run:\s*npx playwright install --with-deps chromium\s*$/m, 'R494 (D412): o Chromium, como no CI');
    assert.ok(i('npm --prefix cli ci') < i('playwright install') && i('playwright install') < i('npm run check'), 'ordem: instalar, Chromium, check');
    assert.match(wfLimpo, /run:\s*node scripts\/preparar-release\.js --tag "\$TAG" --saida release/);
    assert.match(wfLimpo, /TAG:\s*\$\{\{ github\.ref_name \}\}/, 'o nome da tag passa por uma variável, nunca dentro do comando');
    assert.doesNotMatch(wfLimpo, /run:.*\$\{\{/, 'nenhum comando leva `${{ }}` por dentro (injeção pelo nome da tag)');
    assert.match(wfLimpo, /uses:\s*actions\/upload-artifact@[0-9a-f]{40}/);
    for (const uso of [...wfLimpo.matchAll(/uses:\s*(\S+)/g)].map(m => m[1])) assert.match(uso, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `ação não fixada por SHA (C5.4k): ${uso}`);
    assert.match(wfLimpo, /runs-on:\s*ubuntu-latest/);
    assert.match(wfLimpo, /node-version:\s*['"]?22['"]?/);
});

test('prepararRelease: nunca sobrepõe uma release que já está na pasta de saída', () => {
    const raiz = pasta();
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.0.12";\n');
    fs.writeFileSync(path.join(raiz, 'CHANGELOG.md'), CHANGELOG);
    const saida = pasta();
    fs.writeFileSync(path.join(saida, 'latest.json'), '{"antiga":true}');
    let construidos = 0;
    assert.throws(() => R.prepararRelease({ raiz, tag: 'v2.0.12', saida, construirZip: d => { construidos++; fs.writeFileSync(d, 'x'); } }), /saída/i);
    assert.equal(construidos, 0);
    assert.equal(fs.readFileSync(path.join(saida, 'latest.json'), 'utf8'), '{"antiga":true}');
});

// ---------- R483 (D404): o zip é o `git archive` da tag ----------
const { execFileSync } = require('node:child_process');

/** Um repositório git de mentira com dois ficheiros seguidos, um ignorado e a tag v2.0.12. */
function repositorio() {
    const raiz = pasta();
    const git = (/** @type {string[]} */ a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a], { cwd: raiz, encoding: 'utf8' });
    git(['init', '-q']);
    fs.writeFileSync(path.join(raiz, 'version.mjs'), 'export const APP_VERSION = "2.0.12";\n');
    fs.writeFileSync(path.join(raiz, 'CHANGELOG.md'), CHANGELOG);
    fs.mkdirSync(path.join(raiz, 'src'));
    fs.writeFileSync(path.join(raiz, 'src', 'a.js'), 'a\n');
    fs.writeFileSync(path.join(raiz, '.gitignore'), 'segredo.log\n');
    git(['add', '-A']);
    git(['commit', '-q', '-m', 'um']);
    git(['tag', 'v2.0.12']);
    fs.writeFileSync(path.join(raiz, 'segredo.log'), 'da pasta de trabalho\n');
    fs.writeFileSync(path.join(raiz, 'por-gravar.txt'), 'novo\n');
    return { raiz, git };
}

test('R483: construirZipDaTag põe no zip só o que o git segue na tag, na raiz do zip', () => {
    const { raiz } = repositorio();
    const zip = path.join(pasta(), 'a.zip');
    R.construirZipDaTag(raiz, zip, 'v2.0.12');
    const nomes = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n').filter(Boolean).filter(n => !n.endsWith('/')).sort();
    assert.deepEqual(nomes, ['.gitignore', 'CHANGELOG.md', 'src/a.js', 'version.mjs']);
    assert.throws(() => R.construirZipDaTag(raiz, path.join(pasta(), 'b.zip'), 'v9.9.9'), /git archive/);
});

test('R483: conferirTagNoHead só deixa construir com a tag no HEAD e o version.mjs e o CHANGELOG como na tag', () => {
    const { raiz, git } = repositorio();
    assert.doesNotThrow(() => R.conferirTagNoHead(raiz, 'v2.0.12'));
    assert.throws(() => R.conferirTagNoHead(raiz, 'v9.9.9'), /tag/);
    fs.appendFileSync(path.join(raiz, 'CHANGELOG.md'), 'mais\n');
    assert.throws(() => R.conferirTagNoHead(raiz, 'v2.0.12'), /CHANGELOG\.md/);
    git(['checkout', '-q', '--', 'CHANGELOG.md']);
    fs.writeFileSync(path.join(raiz, 'src', 'a.js'), 'b\n');
    git(['commit', '-qam', 'dois']);
    assert.throws(() => R.conferirTagNoHead(raiz, 'v2.0.12'), /HEAD/);
});

