/**
 * Beta D8 (decisão 16 da R440): `npm run compatibilidade` lê a tua conta no InforEstudante (só leitura, como o iA) e escreve em
 * `outputs/compatibilidade-<dia>.txt` a forma do que o site te mostrou, sem nomes, códigos de UC, docentes, ids nem horários. Podes enviá-lo a
 * quem mantém o sniper, para o bot aprender formas novas do site. Nunca clica em «Gravar», nunca escreve a configuração nem a proposta, e recusa
 * se o agendador estiver ativo (regra 5). Camada fina sobre `src/compatibilidade.js`; a lógica e os testes estão lá.
 */
require('dotenv').config();
const { fraseDaLeitura } = require('./motivosDaLeitura');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { recusarSeAgendadorAtivo } = require('./lock');
const { fonteBrowser } = require('./fonteBrowser');
const { lerPlataforma } = require('./lerPlataforma');
const { propostaDeTurmas } = require('./proposta');
const { escreverRelatorio } = require('./compatibilidade');

async function main() {
    recusarSeAgendadorAtivo('compatibilidade');
    const utilizador = process.env.INFORESTUDANTE_USER;
    const palavraPasse = process.env.INFORESTUDANTE_PASS;
    if (!utilizador || !palavraPasse) throw new Error('Preenche as credenciais no .env antes de correr o relatório de compatibilidade.');
    const { APP_VERSION } = await import('../version.mjs');

    // Uma sessão, uma aba, uma UC de cada vez (regra 5).
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    try {
        const page = await (await browser.newContext()).newPage();
        console.log('A fazer login (via .env)...');
        const entrar = async () => { await loginAutomatico(page, utilizador, palavraPasse); await irParaListaDeInscricoes(page); };
        await entrar();
        console.log('A ler a lista e cada UC (só leitura)...');
        const leitura = await lerPlataforma({ fonte: fonteBrowser(page, { log: console.log, renovar: entrar }) });
        if (!leitura.retrato) throw new Error(`Não foi possível ler a plataforma (${fraseDaLeitura(leitura.motivo ?? leitura.estado)}).`);
        const proposta = propostaDeTurmas(leitura.retrato); // sem preferências: só para saber o que ficaria de fora; não se escreve
        const r = escreverRelatorio({ retrato: leitura.retrato, proposta, versao: APP_VERSION, hoje: new Date().toISOString().slice(0, 10) });
        if (!r.escrito) {
            console.log(`Relatório por escrever: ainda tinha ${r.problemas.join(', ')}. Nada foi escrito.`);
            process.exitCode = 1;
            return;
        }
        for (const linha of r.linhas) console.log(linha);
        console.log(`Relatório escrito em ${r.caminho}. Podes enviá-lo a quem mantém o sniper; não tem os teus dados.`);
        if (leitura.estado !== 'completo') console.log(`A leitura não ficou completa (${fraseDaLeitura(leitura.motivo ?? leitura.estado)}); o relatório diz o que se leu.`);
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
