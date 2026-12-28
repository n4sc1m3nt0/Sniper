/**
 * `npm run autopiloto [-- --ucs código,código]`: lê a tua conta no InforEstudante (só leitura), propõe uma turma por tipo de aula de cada UC
 * (sem sobreposições, com as tuas preferências do config.json, se as tiveres) e escreve a proposta em `config.proposto.json`.
 * Com `--aplicar` (depois do «sim» no ecrã) escreve o config.json a partir da proposta, com cópia da versão anterior; sem browser. Depois da proposta escreve o diff («DIFF …»).
 * Com `--aceitar-sobreposicoes` (Beta D7, depois do «sim» próprio no ecrã) aceita uma sobreposição inevitável em vez de recusar a proposta.
 * Com `--listar` só escreve a lista de UCs («UC código nome»), sem abrir nenhuma (é o que o ecrã da CLI usa para deixar escolher as UCs).
 * Nunca clica em «Gravar» e nunca toca no `config.json`: quem o muda, com o teu «sim», é o `aplicarProposta` (D205). Recusa se o agendador
 * estiver ativo (regra 5). Camada fina sobre `src/autopiloto.js`; a lógica e os testes estão lá.
 */
require('dotenv').config();
const { fraseDaLeitura } = require('./motivosDaLeitura');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { recusarSeAgendadorAtivo } = require('./lock');
const { fonteBrowser } = require('./fonteBrowser');
const fs = require('node:fs');
const { lerConfig, caminhoConfig } = require('./config');
const { lerPreferenciasSimples, juntarPreferencias, lerDocentesDoPasso, juntarDocentes } = require('./preferenciasSimples');
const { preferenciasDoCenario } = require('./cenarios');
const { lerHoraHManual } = require('./horaHManual');
const { CODIGO_DE_CADEIRA } = require('./datasLista');
const { porPublicar, ativar, lerVerificacao } = require('./verificacaoDiaria');
const { lerUltimoRetrato } = require('./retratosGuardados');
const { prepararProposta, linhasDoAutopiloto, listarUcs, linhasDaListaDeUcs, linhasDoDiff, diffDaProposta, aplicarPropostaEscrita } = require('./autopiloto');

/** Os códigos de `--ucs a,b` ou `--ucs=a,b`; `undefined` sem a opção. */
function ucsDosArgumentos(/** @type {string[]} */ argv) {
    const i = argv.findIndex(a => a === '--ucs' || a.startsWith('--ucs='));
    if (i < 0) return undefined;
    const valor = argv[i].includes('=') ? argv[i].slice(argv[i].indexOf('=') + 1) : argv[i + 1] ?? '';
    const codigos = valor.split(',').map(c => c.trim()).filter(Boolean);
    if (!codigos.length || codigos.some(c => !CODIGO_DE_CADEIRA.test(c))) throw new Error('--ucs leva códigos de UC, separados por vírgulas.');
    return codigos;
}

/** Beta D2: as respostas do passo «As tuas preferências» (`--preferencias texto` ou `--preferencias=texto`); `undefined` sem a opção. */
function preferenciasDosArgumentos(/** @type {string[]} */ argv) {
    const i = argv.findIndex(a => a === '--preferencias' || a.startsWith('--preferencias='));
    if (i < 0) return undefined;
    const valor = argv[i].includes('=') ? argv[i].slice(argv[i].indexOf('=') + 1) : argv[i + 1];
    if (valor === undefined || valor.startsWith('--')) throw new Error('--preferencias precisa das respostas (livres=…;periodo=…;almoco=…;buracos=…).');
    return lerPreferenciasSimples(valor);
}

/** R526 (item 2): `--cenario id` (o id valida-se já, antes do browser); `undefined` sem a opção. */
function cenarioDosArgumentos(/** @type {string[]} */ argv) {
    const i = argv.indexOf('--cenario');
    if (i < 0) return undefined;
    const id = argv[i + 1];
    if (!id || id.startsWith('--')) throw new Error('--cenario precisa do nome do cenário.');
    preferenciasDoCenario(id, {});
    return id;
}

/** R526: `--docentes preferir=A|B;evitar=C` (ou `--docentes=…`); `undefined` sem a opção. */
function docentesDosArgumentos(/** @type {string[]} */ argv) {
    const i = argv.findIndex(a => a === '--docentes' || a.startsWith('--docentes='));
    if (i < 0) return undefined;
    const valor = argv[i].includes('=') && argv[i].startsWith('--docentes=') ? argv[i].slice('--docentes='.length) : argv[i + 1];
    if (valor === undefined || valor.startsWith('--')) throw new Error('--docentes precisa das listas (preferir=…;evitar=…).');
    return lerDocentesDoPasso(valor);
}

/** Beta D4: a hora H que o aluno escreveu na CLI (`--hora-h "AAAA-MM-DD HH:MM"` ou `--hora-h=…`); `undefined` sem a opção. Valida antes de escrever. */
function horaHDosArgumentos(/** @type {string[]} */ argv, agora = new Date()) {
    const i = argv.findIndex(a => a === '--hora-h' || a.startsWith('--hora-h='));
    if (i < 0) return undefined;
    const valor = argv[i].includes('=') ? argv[i].slice(argv[i].indexOf('=') + 1) : argv[i + 1];
    if (valor === undefined || valor.startsWith('--')) throw new Error('--hora-h precisa do dia e da hora (AAAA-MM-DD HH:MM).');
    return lerHoraHManual(valor, agora);
}

/**
 * As preferências de horário do config.json. Sem config.json devolve `{}` (a proposta usa só a ordem das turmas). Se o ficheiro existe mas
 * não é válido, RECUSA com a razão (D288): propor sem as horas indisponíveis nem o calendário, em silêncio, é o erro que o leitor evita.
 * @param {string} [caminho]
 */
function preferenciasDoConfig(caminho = caminhoConfig()) {
    if (!fs.existsSync(caminho)) return {};
    try { return lerConfig(caminho).preferenciasHorario ?? {}; } catch (err) {
        throw new Error(`O ${caminho} existe mas não é válido. Corrige-o e volta a correr. ${/** @type {Error} */ (err).message}`);
    }
}

/** R563 (D492): corre-se da pasta do sniper, num Mac? Só aí se ativa a verificação diária (um teste corre noutra pasta). */
const podeVerificar = () => fs.existsSync('src/verificacao-diaria-cli.js') && lerVerificacao().disponivel;

/** Depois do «sim»: com algo por publicar, a verificação diária fica ativa. Não conseguir ativá-la não estraga a configuração guardada. */
function linhasDaVerificacao() {
    if (!podeVerificar()) return [];
    const falta = porPublicar(lerUltimoRetrato().retrato, new Date());
    if (!falta.turmas.length && !falta.datas.length) return [];
    return [ativar().ok ? 'Verificação diária: ativa.' : 'Verificação diária: não foi possível ativá-la.'];
}

async function main(argv = process.argv.slice(2)) {
    recusarSeAgendadorAtivo('autopiloto');
    if (argv.includes('--aplicar')) { // I4b-2b: o «sim» já foi dado no ecrã; escreve o config.json a partir da config.proposto.json (com cópia). Sem browser, sem rede.
        const aplicado = aplicarPropostaEscrita({ horaH: horaHDosArgumentos(argv) }); // Beta D4: a hora H da CLI, validada antes de escrever
        for (const linha of aplicado.linhas) console.log(linha);
        if (aplicado.escrito) for (const linha of linhasDaVerificacao()) console.log(linha);
        if (!aplicado.escrito) process.exitCode = 1;
        return;
    }
    if (argv.includes('--prontidao')) { // R526 (item 8): a prontidão do dia D depois do «sim»; sem login nem browser
        const { reunirEntradas, linhasDaProntidao } = require('./prontidao-cli');
        const { avaliarProntidao } = require('./prontidao');
        for (const linha of linhasDaProntidao(avaliarProntidao(await reunirEntradas()))) console.log(linha);
        return;
    }
    const ucs = ucsDosArgumentos(argv);
    const cenarioPedido = cenarioDosArgumentos(argv); // R526 (item 2): antes do browser, para um nome mau parar já
    const doPasso = preferenciasDosArgumentos(argv); // Beta D2: as respostas do passo do iA; antes do browser, para uma resposta má parar já
    const doConfig = argv.includes('--listar') ? {} : preferenciasDoConfig(); // D288: antes das credenciais e do browser; --listar não usa preferências
    const juntas = doPasso && !argv.includes('--listar') ? juntarPreferencias(doConfig, doPasso) : doConfig;
    const docentes = docentesDosArgumentos(argv); // R526 (item 1): os docentes escolhidos depois da primeira proposta
    const preferencias = docentes ? juntarDocentes(juntas, docentes) : juntas;
    const utilizador = process.env.INFORESTUDANTE_USER;
    const palavraPasse = process.env.INFORESTUDANTE_PASS;
    if (!utilizador || !palavraPasse) throw new Error('Preenche as credenciais no .env antes de correr o autopiloto.');

    // Uma sessão, uma aba, uma UC de cada vez (regra 5).
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    try {
        const page = await (await browser.newContext()).newPage();
        console.log('A fazer login (via .env)...');
        const entrar = async () => { await loginAutomatico(page, utilizador, palavraPasse); await irParaListaDeInscricoes(page); };
        await entrar();
        if (argv.includes('--listar')) { // I4b-2a: só a lista de UCs (para o ecrã da CLI escolher); não abre nenhuma UC
            const lista = await listarUcs({ fonte: fonteBrowser(page, { log: console.log, renovar: entrar }) });
            if (lista.estado !== 'ok') throw new Error(`A lista de cadeiras não foi lida: ${fraseDaLeitura(lista.motivo)}.`);
            for (const linha of linhasDaListaDeUcs(lista.ucs, lista.sugeridas)) console.log(linha); // R525: com a nota e as sugeridas
            return;
        }
        console.log('A ler as tuas UCs...');
        const resultado = await prepararProposta({ fonte: fonteBrowser(page, { log: console.log, renovar: entrar }), ucs, preferencias, guardarPreferencias: Boolean(doPasso || docentes), aceitarSobreposicoes: argv.includes('--aceitar-sobreposicoes'), ...(cenarioPedido ? { cenario: cenarioPedido } : {}) });
        console.log('PROPOSTA'); // a CLI lê daqui para baixo (o que vem antes é o progresso da leitura)
        for (const linha of linhasDoAutopiloto(resultado)) console.log(linha);
        const falta = resultado.estado === 'ok' && podeVerificar() ? porPublicar(resultado.retrato, new Date()) : null;
        if (falta && (falta.turmas.length || falta.datas.length)) console.log('Ao guardar, fica ativa uma consulta diária ao InforEstudante (só leitura), com notificação quando houver publicações.'); // R563
        if (resultado.estado === 'ok') for (const linha of linhasDoDiff(diffDaProposta(/** @type {any} */ (resultado.proposta)))) console.log(linha); // I4b-2b: o que o «sim» mudaria
        if (resultado.estado !== 'ok') process.exitCode = 1;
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

module.exports = { main, ucsDosArgumentos, preferenciasDoConfig, preferenciasDosArgumentos, horaHDosArgumentos };
