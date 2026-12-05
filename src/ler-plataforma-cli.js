/**
 * `npm run ler-plataforma`: lê a tua conta no InforEstudante (a lista, a página de cada UC e o feed de horários) e MOSTRA o retrato no terminal.
 * SÓ LEITURA: nunca clica em «Gravar», nunca toca no `config.json` e não escreve ficheiros (a pasta `retratos/` depende da D210). Recusa se o
 * agendador estiver ativo (regra 5). Camada fina sobre `src/lerPlataforma.js` e `src/fonteBrowser.js`; a lógica e os testes estão lá.
 */
require('dotenv').config();
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { recusarSeAgendadorAtivo } = require('./lock');
const { lerPlataforma } = require('./lerPlataforma');
const { fonteBrowser } = require('./fonteBrowser');

/** @param {NonNullable<Awaited<ReturnType<typeof lerPlataforma>>['retrato']>} retrato */
function mostrar(retrato) {
    for (const uc of retrato.ucs) {
        const datas = uc.inicio && uc.fim ? `inscrições ${uc.inicio.dia} ${uc.inicio.hora} a ${uc.fim.dia} ${uc.fim.hora}` : 'sem datas';
        console.log(`${uc.codigo}  ${uc.nome} (${uc.regime}; ${datas})`);
        if (!uc.pagina) console.log('    página não lida');
        for (const t of uc.turmas) console.log(`    ${t.codigo.padEnd(8)} vagas ${String(t.vagas ?? '?').padStart(3)}  ${t.estado.padEnd(10)} ${t.horario ?? 'sem horário'}`);
    }
    for (const aviso of retrato.avisos) console.log(`  AVISO: ${aviso.uc || '-'} ${aviso.campo} ${aviso.motivo}${aviso.n ? ` (${aviso.n})` : ''}`);
}

async function main() {
    recusarSeAgendadorAtivo('ler-plataforma');
    const utilizador = process.env.INFORESTUDANTE_USER;
    const palavraPasse = process.env.INFORESTUDANTE_PASS;
    if (!utilizador || !palavraPasse) throw new Error('Preenche as credenciais no .env antes de correr o ler-plataforma.');

    // Uma sessão, uma aba, uma UC de cada vez (regra 5).
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    try {
        const page = await (await browser.newContext()).newPage();
        console.log('A fazer login (via .env)...');
        await loginAutomatico(page, utilizador, palavraPasse);
        await irParaListaDeInscricoes(page);
        console.log('A ler a lista e cada UC, com uma pausa entre elas (só leitura)...');
        const resultado = await lerPlataforma({ fonte: fonteBrowser(page, { log: console.log }) });
        console.log('');
        if (resultado.retrato) mostrar(resultado.retrato);
        console.log(`\nLeitura ${resultado.estado}${resultado.motivo ? ` (${resultado.motivo})` : ''} às ${resultado.lidoEm}.`);
        if (resultado.estado !== 'completo') process.exitCode = 1;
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

module.exports = { main, mostrar };
