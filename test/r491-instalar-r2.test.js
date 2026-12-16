const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { releaseR2, ambienteR2 } = require('./ajudas/release-r2.js');

// R491 (D409): o `instalar.sh` vai buscar a release ao bucket R2 (`latest.json`, zip, `.sha256`, `.sig`). Confere o sha256 E a
// assinatura Ed25519 com a chave pública embutida ANTES de extrair. A verificação é obrigatória: sem `.sig`, com um `.sig` de outra
// chave, ou com um zip trocado depois de assinado, para e não cria pasta nenhuma. Aqui corre contra um R2 falso em `file://`.
const RAIZ = path.join(__dirname, '..');
const SCRIPT = path.join(RAIZ, 'instalar.sh');
const VERSAO = '2.1.0-beta.491';
const BASE_URL = 'https://pub-b879e03b9ca94c8093a689912c9b3642.r2.dev';

/** @param {{ semSig?: boolean, sigDeOutraChave?: boolean, zipTrocado?: boolean }} [opcoes] */
function cenario(opcoes = {}) {
    const rel = releaseR2({
        versao: VERSAO, ...opcoes,
        conteudo: pasta => fs.writeFileSync(path.join(pasta, 'version.mjs'), `export const APP_VERSION = "${VERSAO}";\n`)
    });
    return { ...rel, casa: fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r491-casa-')) };
}

function instalar(/** @type {ReturnType<typeof cenario>} */ c, /** @type {Record<string, string>} */ env = {}) {
    return spawnSync('bash', [SCRIPT], {
        encoding: 'utf8',
        env: { PATH: process.env.PATH, HOME: c.casa, ...ambienteR2(c), SNIPER_SEM_DEPENDENCIAS: '1', ...env }
    });
}

test('491: com o sha256 e a assinatura certos, instala a versão do latest.json e diz que conferiu os dois', () => {
    const c = cenario();
    const r = instalar(c);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /sha256 conferido/);
    assert.match(r.stdout, /assinatura conferida/);
    assert.ok(fs.existsSync(path.join(c.casa, 'Sniper', 'version.mjs')));
});

for (const [caso, opcoes] of /** @type {const} */ ([
    ['sem .sig', { semSig: true }],
    ['com um .sig de outra chave', { sigDeOutraChave: true }],
    ['com o zip trocado depois de assinado (e o .sha256 a acompanhá-lo)', { zipTrocado: true }]
])) {
    test(`491: ${caso}, para antes de extrair e não cria pasta nenhuma`, () => {
        const c = cenario(opcoes);
        const r = instalar(c);
        assert.notEqual(r.status, 0);
        assert.match(r.stderr, /assinatura/);
        assert.deepEqual(fs.readdirSync(c.casa), [], 'nenhuma pasta criada');
    });
}

test('491: com uma chave pública ilegível ou um .sig que não é base64, falha fechado', () => {
    const c = cenario();
    const r = instalar(c, { SNIPER_CHAVE_PUBLICA: 'não é uma chave' });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /assinatura/);
    assert.deepEqual(fs.readdirSync(c.casa), []);
    const d = cenario();
    fs.writeFileSync(`${d.zip}.sig`, '%%% lixo %%%\n');
    const r2 = instalar(d);
    assert.notEqual(r2.status, 0);
    assert.deepEqual(fs.readdirSync(d.casa), []);
});

test('491: SNIPER_VERSAO também exige a assinatura', () => {
    const c = cenario({ semSig: true });
    const r = instalar(c, { SNIPER_VERSAO: VERSAO });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /assinatura/);
});

test('491: sem latest.json no R2, diz que não encontrou a release', () => {
    const c = cenario();
    fs.rmSync(path.join(c.base, 'latest.json'));
    const r = instalar(c);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /latest\.json/);
    assert.deepEqual(fs.readdirSync(c.casa), []);
});

test('491: um latest.json com uma versão ou um ficheiro estranhos não passa', () => {
    for (const latest of [{ versao: '../x', ficheiro: 'a.zip' }, { versao: VERSAO, ficheiro: '../../etc/passwd' }, { versao: VERSAO }]) {
        const c = cenario();
        fs.writeFileSync(path.join(c.base, 'latest.json'), JSON.stringify(latest));
        const r = instalar(c);
        assert.notEqual(r.status, 0, JSON.stringify(latest));
        assert.deepEqual(fs.readdirSync(c.casa), [], JSON.stringify(latest));
    }
});

test('491: o BASE_URL e a chave pública do instalador são os do docs/DISTRIBUICAO-R2.md', () => {
    const fonte = fs.readFileSync(SCRIPT, 'utf8');
    const doc = fs.readFileSync(path.join(RAIZ, 'docs', 'DISTRIBUICAO-R2.md'), 'utf8');
    assert.match(fonte, new RegExp(`^BASE_URL="\\$\\{SNIPER_BASE_URL:-${BASE_URL.replaceAll('.', '\\.')}\\}"$`, 'm'));
    assert.ok(doc.includes(BASE_URL));
    const chaveDoDoc = /-----BEGIN PUBLIC KEY-----\s+(\S+)\s+-----END PUBLIC KEY-----/.exec(doc);
    assert.ok(chaveDoDoc, 'o documento tem a chave pública');
    assert.ok(fonte.includes(chaveDoDoc[1]), 'o instalador embute a mesma chave');
});

test('491: o README e o guia de outro computador dão o curl do R2', () => {
    for (const f of ['README.md', path.join('docs', 'INSTALAR-NOUTRO-COMPUTADOR.md')]) {
        const texto = fs.readFileSync(path.join(RAIZ, f), 'utf8');
        assert.ok(texto.includes(`curl -fsSL ${BASE_URL}/instalar.sh | bash`), f);
        assert.doesNotMatch(texto, /raw\.githubusercontent\.com/, f);
    }
});
