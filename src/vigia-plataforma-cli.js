/**
 * `npm run vigia-plataforma`: lê a tua conta no InforEstudante (só leitura), compara com a leitura anterior (`retratos/<perfil>/ultimo.json`), mostra o que
 * mudou e avisa por push o que é alerta (D253, D256). Nunca clica em «Gravar» e nunca toca no `config.json`. Recusa se o agendador estiver
 * ativo (regra 5). Camada fina sobre `src/vigiaLeituras.js`; a lógica e os testes estão lá. (O `npm run vigia` é outra coisa: vigia vagas.)
 */
require('dotenv').config();
const { fraseDaLeitura } = require('./motivosDaLeitura');
const { contar } = require('./plural');
const { chromium } = require('playwright');
const { lerConfig } = require('./config');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { recusarSeAgendadorAtivo } = require('./lock');
const { fonteBrowser } = require('./fonteBrowser');
const { vigiarLeituras, textoDoAviso } = require('./vigiaLeituras');
const { acompanhar } = require('./aoVivo');

/**
 * A leitura e a comparação, sem escrever o resultado: a verificação diária (R563) também a usa.
 * @param {Partial<Parameters<typeof vigiarLeituras>[0]>} [opcoes]
 */
async function lerEVigiar({ log = console.log, ...opcoes } = {}) {
    recusarSeAgendadorAtivo('vigia-plataforma');
    const config = lerConfig();
    const utilizador = process.env.INFORESTUDANTE_USER;
    const palavraPasse = process.env.INFORESTUDANTE_PASS;
    if (!utilizador || !palavraPasse) throw new Error('Preenche as credenciais no .env antes de correr o vigia-plataforma.');

    // Uma sessão, uma aba, uma UC de cada vez (regra 5).
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    try {
        const page = acompanhar(await (await browser.newContext()).newPage(), 'verificacao');
        log('A fazer login (via .env)...');
        const entrar = async () => { await loginAutomatico(page, utilizador, palavraPasse); await irParaListaDeInscricoes(page); };
        await entrar();
        log('A ler as tuas UCs...');
        return await vigiarLeituras({ fonte: fonteBrowser(page, { log, renovar: entrar }), config, log, ...opcoes });
    } finally {
        await browser.close();
    }
}

async function main() {
    const r = await lerEVigiar();
    console.log(`\nLeitura ${r.estado}${r.motivo ? ` (${fraseDaLeitura(r.motivo)})` : ''} às ${r.lidoEm}.`);
    if (r.primeira) console.log('Primeira leitura: nada com que comparar; guardada para a próxima.');
    if (r.baseMotivo) console.log(`A leitura anterior está ${r.baseMotivo}: não se comparou; a nova repõe-na.`);
    for (const a of r.alertas) console.log(`ALERTA  ${textoDoAviso(a)}${a.nome ? `  (${a.nome})` : ''}`);
    for (const n of r.naoVerificadas) console.log(`NÃO VERIFICADA  UC ${n.uc} (${n.nome}): a página não foi lida`);
    if (r.registo.length) console.log(`${contar(r.registo.length, 'alteração', 'alterações')} só para o registo.`);
    if (r.alertas.length) console.log(r.avisado ? 'Aviso enviado.' : 'Aviso não enviado (push desligado ou falhou).');
    console.log(r.guardado ? 'Leitura guardada em retratos/ (a pasta do perfil).' : `Leitura não guardada (${r.guardadoMotivo ?? 'sem retrato'}).`);
    if (r.estado !== 'completo') process.exitCode = 1;
}

if (require.main === module) {
    main().catch(err => {
        console.error('Erro:', /** @type {Error} */ (err).message);
        process.exit(1);
    });
}

module.exports = { main, lerEVigiar };
