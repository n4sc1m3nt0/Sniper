require('dotenv').config();
const { contar } = require('./plural');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { guardarSessao } = require('./escritaPrivada');
const { recusarSeAgendadorAtivo } = require('./lock');
const { acompanhar } = require('./aoVivo');

const HEADLESS = process.env.HEADLESS === 'true';

async function main() {
    recusarSeAgendadorAtivo('listar');
    const browser = await chromium.launch({ headless: HEADLESS });
    const context = await browser.newContext();
    const page = acompanhar(await context.newPage(), 'leitura');

    console.log('A fazer login automático (via .env)...');
    await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
    console.log('Login conseguido.');

    await guardarSessao(context);
    console.log('Sessão guardada em auth.json.');

    await irParaListaDeInscricoes(page);
    await page.waitForLoadState('domcontentloaded');

    console.log('Na lista de UCs. A procurar todos os links "Inscrições"...');

    const linhas = await page.locator('a', { hasText: 'Inscrições' }).evaluateAll(elements =>
        elements.map((el, i) => {
            const linhaDaTabela = /** @type {HTMLElement | null} */ (el.closest('tr'));
            return {
                indice: i,
                texto: linhaDaTabela ? linhaDaTabela.innerText.replace(/\s+/g, ' ').trim() : /** @type {HTMLElement} */ (el).innerText
            };
        })
    );

    console.log(`${contar(linhas.length, 'ligação', 'ligações')} «Inscrições»:`);
    for (const linha of linhas) {
        console.log(`  [${linha.indice}] ${linha.texto}`);
    }

    console.log('');
    console.log('A página vai ficar aberta e em pausa.');
    console.log('Clica na UC que queres testar (link "Inscrições" correspondente) e vê');
    console.log('no Inspector o que acontece a seguir (seleção de turma, botão de confirmar).');

    await page.pause();
    await browser.close();
}

if (require.main === module) {
    main().catch(err => {
        console.error('Erro:', /** @type {Error} */ (err).message);
        process.exit(1);
    });
}

module.exports = { main };
