const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// R262 (C6.1, D201): o CI do GitHub Actions é só texto no repositório; estes testes guardam as regras dele sem correr o GitHub.
// Sem segredos (D5), Ubuntu primeiro, nunca uma gravação real, só o que o `check` e os testes da CLI já garantem.
const CAMINHO = path.join(__dirname, '..', '.github', 'workflows', 'ci.yml');
const existe = fs.existsSync(CAMINHO);
const texto = existe ? fs.readFileSync(CAMINHO, 'utf8') : '';
const semComentarios = texto.split('\n').filter(l => !/^\s*#/.test(l)).join('\n');

test('o workflow de CI existe', () => {
    assert.ok(existe, '.github/workflows/ci.yml em falta');
});

test('só corre à mão, nunca em cada push (D550), em Ubuntu, com Node 22 (o do package.json)', () => {
    assert.match(semComentarios, /^on:\s*\n\s+workflow_dispatch:/m);
    assert.doesNotMatch(semComentarios, /^\s+(?:push|pull_request):/m);
    assert.match(semComentarios, /runs-on:\s*ubuntu-latest/);
    assert.match(semComentarios, /node-version:\s*['"]?22['"]?/);
    assert.doesNotMatch(semComentarios, /macos|windows/i, 'macOS e Windows só quando os gates G-7 a G-9 saírem da suspensão (D201)');
});

test('instala com `npm ci` na raiz e na cli/ e corre `npm run check` e os testes da CLI (com o limiar de cobertura)', () => {
    assert.match(semComentarios, /run:\s*npm ci\s*$/m);
    assert.match(semComentarios, /run:\s*npm --prefix cli ci\s*$/m);
    assert.match(semComentarios, /run:\s*npm run check\s*$/m);
    assert.match(semComentarios, /run:\s*node scripts\/cobertura\.js --cli\s*$/m); // C5.4h4b: os testes da CLI, com o limiar de cobertura (o `npm --prefix cli test` já não corre à parte)
    assert.ok(semComentarios.indexOf('npm ci') < semComentarios.indexOf('npm run check'), 'instalar antes de testar');
});

test('sem segredos, sem gravação real, com permissões só de leitura (D5, regra 1)', () => {
    assert.doesNotMatch(semComentarios, /secrets\./i, 'o CI não usa segredos');
    assert.doesNotMatch(semComentarios, /DRY_RUN:\s*['"]?(false|0|no|não)/i);
    assert.match(semComentarios, /DRY_RUN:\s*['"]?true['"]?/);
    assert.doesNotMatch(semComentarios, /\b(inscrever|agendar|inscrever-agora)\b/, 'o CI nunca corre o bot');
    assert.match(semComentarios, /permissions:\s*\n\s+contents:\s*read/);
    assert.doesNotMatch(semComentarios, /pull_request_target/, 'um PR de fora não corre com permissões do repositório');
});

test('as ações vêm de fontes oficiais, fixadas por SHA de 40 caracteres com a versão em comentário (C5.4k, AN-B7, D379)', () => {
    const usos = [...semComentarios.matchAll(/uses:\s*(\S+)/g)].map(m => m[1]);
    assert.ok(usos.length >= 2, 'checkout e setup-node');
    for (const uso of usos) {
        assert.match(uso, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `ação não oficial ou não fixada por SHA: ${uso}`);
    }
    for (const linha of texto.split('\n').filter(l => /^\s*-?\s*uses:/.test(l))) {
        assert.match(linha, /@[0-9a-f]{40}\s+# v\d+\.\d+\.\d+\s*$/, `falta a versão em comentário a seguir ao SHA: ${linha.trim()}`);
    }
});

test('corre `npm audit` na raiz e na cli/, depois de instalar e antes do check (C5.4k, AN-B7, D379)', () => {
    assert.match(semComentarios, /run:\s*npm audit\s*$/m);
    assert.match(semComentarios, /run:\s*npm --prefix cli audit\s*$/m);
    const i = s => semComentarios.indexOf(s);
    assert.ok(i('npm --prefix cli ci') < i('npm audit') && i('npm audit') < i('npm run check'), 'ordem: instalar, auditar, check');
});

test('o CI instala o Chromium do Playwright (com as dependências do Ubuntu) antes do check (R494, D412: os limiares de cobertura medem-se com os testes do browser)', () => {
    assert.match(semComentarios, /run:\s*npx playwright install --with-deps chromium\s*$/m);
    const i = (/** @type {string} */ s) => semComentarios.indexOf(s);
    assert.ok(i('npm --prefix cli ci') < i('playwright install') && i('playwright install') < i('npm run check'), 'ordem: instalar, Chromium, check');
});
