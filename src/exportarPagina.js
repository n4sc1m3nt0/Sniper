/**
 * Só LEITURA. Entra na primeira UC do config.json, espera pelo calendário
 * carregar e guarda em debug/: o HTML da página, um screenshot e as
 * respostas JSON que a página pediu (provavelmente os eventos do horário).
 * Nunca marca checkboxes nem clica em "Gravar".
 *
 *   node src/exportarPagina.js
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { caminhoConfig } = require('./config');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { guardarSessao } = require('./escritaPrivada');
const { entrarNaPaginaDaUC, guardarHtml, guardarScreenshot, navegarComRetries } = require('./nucleo');

const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
const HEADLESS = process.env.HEADLESS === 'true';
/** @param {...unknown} a */
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function main() {
    const config = JSON.parse(fs.readFileSync(caminhoConfig(), 'utf-8'));
    const uc = config.unidadesCurriculares[0];
    if (!uc || /PREENCHER/i.test(uc.nome)) {
        throw new Error('Põe em config.json, como 1.ª UC, o nome exato de uma UC real (serve só para abrir a página).');
    }
    fs.mkdirSync('debug', { recursive: true });

    const browser = await chromium.launch({ headless: HEADLESS });
    const context = fs.existsSync('auth.json')
        ? await browser.newContext({ storageState: 'auth.json' })
        : await browser.newContext();
    const page = await context.newPage();

    /** @type {unknown[]} */
    const jsons = [];
    page.on('response', async resp => {
        try {
            const ct = resp.headers()['content-type'] || '';
            if (/json/i.test(ct)) jsons.push({ url: resp.url(), corpo: await resp.text() });
        } catch (_) { /* ignorar respostas sem corpo */ }
    });

    await navegarComRetries(page, `${BASE_URL}/nonio/`, log);
    if (page.url().toLowerCase().includes('login')) {
        await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
        await guardarSessao(context);
    }
    await irParaListaDeInscricoes(page);
    if (!(await entrarNaPaginaDaUC(page, uc, log))) {
        log('Screenshot da lista:', await guardarScreenshot(page, 'lista-uc-nao-encontrada'));
        log('HTML da lista:', await guardarHtml(page, 'lista-uc-nao-encontrada'));
        throw new Error(`Não encontrei a UC "${uc.nome}" na lista (guardei screenshot e HTML em screenshots/ e debug/).`);
    }

    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(6000);
    log('HTML (vista semana):', await guardarHtml(page, 'uc-semana'));
    log('Screenshot:', await guardarScreenshot(page, 'uc-semana'));

    const botaoLista = page.getByRole('button', { name: 'Lista', exact: true });
    if (await botaoLista.count() > 0) {
        await botaoLista.first().click().catch(() => {});
        await page.waitForTimeout(2000);
        log('HTML (vista lista):', await guardarHtml(page, 'uc-lista'));
    }

    const ficheiroJson = path.join('debug', `${Date.now()}-respostas-json.json`);
    fs.writeFileSync(ficheiroJson, JSON.stringify(jsons, null, 2));
    log(`Respostas JSON (${jsons.length}):`, ficheiroJson);

    await browser.close();
}

if (require.main === module) {
    // C5.1a-2 (N2): regra 5 antes de abrir o browser com a conta.
    try { require('./lock').recusarSeAgendadorAtivo('exportar'); } catch (err) { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); }
    main().catch(err => { console.error('Erro:', err.message); process.exit(1); });
}

module.exports = { main };
