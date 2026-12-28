/**
 * `npm run ler-plataforma`: lê a tua conta no InforEstudante (a lista, a página de cada UC e o feed de horários) e MOSTRA o retrato no terminal.
 * SÓ LEITURA: nunca clica em «Gravar», nunca toca no `config.json` (só o lê) e a única coisa que escreve é a medida «proposta» em
 * `prontidao.estado.json` (P5c-3a; a pasta `retratos/` depende da D210). Recusa se o agendador estiver ativo (regra 5). Camada fina sobre `src/lerPlataforma.js` e `src/fonteBrowser.js`; a lógica e os testes estão lá.
 */
require('dotenv').config();
const { fraseDaLeitura } = require('./motivosDaLeitura');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { recusarSeAgendadorAtivo } = require('./lock');
const { lerPlataforma } = require('./lerPlataforma');
const { fonteBrowser } = require('./fonteBrowser');
const { lerConfig } = require('./config');
const { compararConfigComRetrato } = require('./propostaVsRetrato');
const { registarMedidaDaProposta } = require('./prontidaoEstado');
const { acompanhar } = require('./aoVivo');

/**
 * P5c-3a: depois de uma leitura completa, compara a config em uso com ela e guarda o resultado para a prontidão. Nunca lança: sem config legível
 * ou com leitura incompleta não conclui nada (a prontidão fica «por ver»). Devolve `bate` (true, false ou null).
 * @param {{ estado: string, retrato?: any }} resultado
 * @param {{ lerConfig?: () => any, registar?: (bate: boolean | null) => boolean, log?: (linha: string) => void }} [opcoes]
 * @returns {boolean | null}
 */
function medirProposta(resultado, { lerConfig: ler = () => lerConfig(), registar = registarMedidaDaProposta, log = console.log } = {}) {
    if (resultado.estado !== 'completo' || !resultado.retrato) return null;
    let config;
    try { config = ler(); } catch (err) {
        log(`Proposta por comparar (${/** @type {Error} */ (err).message.split('\n')[0]}); na prontidão fica por ver.`);
        return null;
    }
    const { bate, motivos } = compararConfigComRetrato(config, resultado.retrato);
    if (bate === true) log('Proposta: a config bate com a leitura (todas as UCs e turmas existem).');
    else if (bate === false) { log('Proposta: a plataforma mudou desde que a config foi confirmada:'); for (const m of motivos) log(`  - ${m}`); } else log('Proposta: não deu para comparar (alguma UC sem página lida); na prontidão fica por ver.');
    registar(bate);
    return bate;
}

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
        const page = acompanhar(await (await browser.newContext()).newPage(), 'leitura');
        console.log('A fazer login (via .env)...');
        const entrar = async () => { await loginAutomatico(page, utilizador, palavraPasse); await irParaListaDeInscricoes(page); };
        await entrar();
        console.log('A ler as tuas UCs...');
        const resultado = await lerPlataforma({ fonte: fonteBrowser(page, { log: console.log, renovar: entrar }) });
        console.log('');
        if (resultado.retrato) mostrar(resultado.retrato);
        console.log(`\nLeitura ${resultado.estado}${resultado.motivo ? ` (${fraseDaLeitura(resultado.motivo)})` : ''} às ${resultado.lidoEm}.`);
        medirProposta(resultado);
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

module.exports = { main, mostrar, medirProposta };
