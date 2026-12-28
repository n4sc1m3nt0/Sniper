/**
 * `npm run configurar`: lê a tua conta no InforEstudante (a lista e a página de
 * cada UC) e escreve a proposta em `config.proposto.json`. SÓ LEITURA: nunca
 * clica em «Gravar» e nunca toca no `config.json`. Camada fina sobre
 * `src/configurar.js`; a lógica e os testes estão lá.
 */
require('dotenv').config();
const { contar } = require('./plural');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { recusarSeAgendadorAtivo } = require('./lock');
const { executarConfigurar } = require('./configurar');

async function main() {
    recusarSeAgendadorAtivo('configurar');
    const utilizador = process.env.INFORESTUDANTE_USER;
    const palavraPasse = process.env.INFORESTUDANTE_PASS;
    if (!utilizador || !palavraPasse) throw new Error('Preenche as credenciais no .env antes de correr o configurar.');

    // Uma sessão, uma aba, uma UC de cada vez (regra 5).
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    try {
        const page = await (await browser.newContext()).newPage();
        console.log('A fazer login (via .env)...');
        await loginAutomatico(page, utilizador, palavraPasse);
        await irParaListaDeInscricoes(page);
        console.log('A ler as tuas UCs...');
        const { caminho, avisos, config } = await executarConfigurar(page, { log: console.log });
        console.log('');
        console.log(`Proposta com ${contar(config.unidadesCurriculares.length, 'UC')} escrita em ${caminho}.`);
        for (const aviso of avisos) console.log(`  AVISO: ${aviso}`);
        console.log('Substitui cada «PREENCHER» pelas turmas que queres, por ordem de preferência, e copia o resultado para o config.json à mão.');
    } finally {
        await browser.close();
    }
}

if (require.main === module) {
    main().catch(err => {
        console.error('Erro:', /** @type {Error} */ (err).message);
        process.exit(1);
    });
}

module.exports = { main };
