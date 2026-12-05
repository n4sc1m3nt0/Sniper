const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { referenciaFixture, assinaturaEstrutural } = require('../src/deriva');

test('associa cada fixture conhecida a uma classificação estrutural', () => {
    assert.equal(/** @type {any} */ (referenciaFixture('Análise Matemática I')).estado, 'inscricoes_abertas');
    assert.equal(/** @type {any} */ (referenciaFixture('Análise Matemática II')).estado, 'desconhecido');
    assert.equal(referenciaFixture('UC sem captura'), null);
});

test('compara a estrutura das tabelas ignorando apenas espaçamento textual', async t => {
    let browser;
    try { browser = await chromium.launch({ headless: true }); } catch (_) { t.skip('browser indisponível'); return; } // o CI não instala o Chromium (D201)
    try {
        const page = await browser.newPage();
        await page.route('**/*', rota => rota.abort());
        const html = fs.readFileSync(path.join(__dirname, 'fixtures/real/01-analise-matematica-i.html'), 'utf8');
        await page.setContent(html);
        const original = await assinaturaEstrutural(page);
        await page.setContent(html.replaceAll('Inscrever', ' Inscrever  '));
        assert.deepEqual(await assinaturaEstrutural(page), original);
        await page.setContent(html.replace('<th class="cellheader">Vagas</th>', '<th class="cellheader">Vagas</th><th>Extra</th>'));
        assert.notDeepEqual(await assinaturaEstrutural(page), original);
    } finally {
        await browser.close();
    }
});
