const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { etapas } = require('../scripts/check');

const RAIZ = path.join(__dirname, '..');
const lerJson = caminho => JSON.parse(fs.readFileSync(path.join(RAIZ, caminho), 'utf8'));

function ficheirosJs(pasta) {
    const encontrados = [];
    for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
        const completo = path.join(pasta, item.name);
        if (item.isDirectory()) encontrados.push(...ficheirosJs(completo));
        else if (/\.(?:js|mjs)$/.test(item.name)) encontrados.push(completo);
    }
    return encontrados;
}

test('o núcleo nunca carrega o Ink, o React nem a pasta da CLI (D86, princípio 7)', () => {
    const ofensas = [];
    for (const pasta of ['src', 'scripts', 'mock']) {
        for (const ficheiro of ficheirosJs(path.join(RAIZ, pasta))) {
            const texto = fs.readFileSync(ficheiro, 'utf8');
            if (/(?:require\(|from\s+|import\()\s*['"](?:ink|react|ink-testing-library)(?:['"/])/.test(texto)
                || /(?:require\(|from\s+|import\()\s*['"](?:\.\.?\/)+cli\//.test(texto)) {
                ofensas.push(path.relative(RAIZ, ficheiro));
            }
        }
    }
    assert.deepEqual(ofensas, []);
});

test('a raiz não depende do Ink nem do React e pede Node 22 (D86)', () => {
    const raiz = lerJson('package.json');
    const todas = { ...raiz.dependencies, ...raiz.devDependencies };
    for (const nome of ['ink', 'react', 'ink-testing-library']) assert.equal(todas[nome], undefined, nome);
    assert.equal(raiz.engines.node, '>=22');
});

test('a pasta cli/ é isolada: ESM, privada, Node 22, versões exatas e lockfile (D86)', () => {
    const cli = lerJson('cli/package.json');
    assert.equal(cli.private, true);
    assert.equal(cli.type, 'module');
    assert.equal(cli.engines.node, '>=22');
    const versoes = { ...cli.dependencies, ...cli.devDependencies };
    assert.ok(Object.keys(versoes).length >= 3);
    for (const [nome, versao] of Object.entries(versoes)) if (nome === 'ink') assert.equal(versao, 'file:./ink', 'a Ink é a do projeto (R582, D517)'); else assert.match(versao, /^\d+\.\d+\.\d+$/, `${nome} fixado exatamente`);
    assert.ok(fs.existsSync(path.join(RAIZ, 'cli', 'package-lock.json')), 'cli/package-lock.json');
});

test('os testes da raiz não apanham os da CLI e a CLI tem o seu comando (D86)', () => {
    const raiz = lerJson('package.json');
    assert.equal(raiz.scripts.test, 'node --test "test/**/*.test.js"');
    assert.equal(raiz.scripts['cli:test'], 'npm --prefix cli test');
    const etapa = etapas().find(e => e.nome === 'Testes unitários e de integração');
    assert.deepEqual(etapa?.args, ['scripts/cobertura.js']); // C5.4h4: o passo corre os testes pelo script da cobertura
    assert.equal(require('../scripts/cobertura').GLOB, 'test/**/*.test.js', 'e o script corre só os da raiz');
});
