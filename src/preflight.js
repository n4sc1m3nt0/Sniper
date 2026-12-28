const { contar } = require('./plural');
const fs = require('node:fs');
const { lerConfig, caminhoConfig, perfisDaUC } = require('./config');
const { selecionarUCs, VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');
const { loginFoiRecusado, CODIGO_LOGIN_RECUSADO } = require('./login');
const { sincronizarRelogioServidor } = require('./relogio');
const { enviarNtfy } = require('./notificacoes');
const { enviarEmail, VARIAVEL_CHAVE } = require('./email');
const { acompanhar } = require('./aoVivo');

function verificarAmbiente(env = process.env) {
    return {
        utilizador: Boolean(env.INFORESTUDANTE_USER?.trim()),
        password: Boolean(env.INFORESTUDANTE_PASS?.trim())
    };
}

/**
 * @param {any} config o `config.json` já validado por `lerConfig`
 * @param {Record<string, string | undefined>} [env]
 */
async function testarLoginReal(config, env = process.env) {
    const { chromium } = require('playwright');
    const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
    const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes, linhasDaTurma, turmasNaLista } = require('./nucleo');
    const base = env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    const browser = await chromium.launch({ headless: true });
    try {
        const context = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const page = acompanhar(await context.newPage(), 'verificacoes');
        await navegarComRetries(page, `${base}/nonio/`, () => {});
        if (page.url().toLowerCase().includes('login')) {
            await loginAutomatico(page, env.INFORESTUDANTE_USER, env.INFORESTUDANTE_PASS);
        }
        await irParaListaDeInscricoes(page);
        const verificacoes = [];
        for (const uc of config.unidadesCurriculares) {
            await garantirNaListaDeInscricoes(page, () => {});
            // Só leitura: o que a coluna "Turmas" da lista mostra para esta UC
            // (é daqui que o bot confirma uma gravação).
            const naLista = await turmasNaLista(page, uc).catch(() => null);
            const encontrada = await entrarNaPaginaDaUC(page, uc, () => {});
            if (!encontrada) {
                verificacoes.push({ uc: uc.nome, existe: false, turmas: [], naLista });
                continue;
            }
            const turmas = [];
            for (const codigo of uc.opcoes) turmas.push({ codigo, existe: (await linhasDaTurma(page, codigo)).length > 0 });
            verificacoes.push({ uc: uc.nome, existe: true, turmas, naLista });
        }
        return verificacoes;
    } finally {
        await browser.close();
    }
}

/**
 * Testa cada canal de alerta de forma independente: `--ntfy` envia só o push, `--email` só o email.
 * Sem a opção, nada é enviado. A chave do email nunca é escrita.
 * @param {{config: any, testarNtfy?: boolean, testarEmail?: boolean, env?: Record<string, string | undefined>, fetchImpl?: typeof fetch, registar: (nome: string, estado: string, detalhe?: string) => void, log?: (linha: string) => void}} opcoes
 */
async function testarCanaisAlerta({ config, testarNtfy = false, testarEmail = false, env = process.env, fetchImpl = globalThis.fetch, registar, log = _linha => {} }) {
    const notificacao = config?.notificacao;
    if (testarNtfy && notificacao?.ativa && notificacao.ntfyTopic) {
        const ok = await enviarNtfy(config, 'Teste preflight sniper', 'Notificação de teste do comando preflight.', log, fetchImpl);
        registar('Notificação ntfy', ok ? 'OK' : 'FALHA', ok ? 'push enviado' : 'pedido falhou');
    } else {
        registar('Notificação ntfy', 'IGNORADO', notificacao?.ativa && notificacao.ntfyTopic ? 'executa com --ntfy para enviar uma notificação de teste' : 'ntfy não está ativa no config.json');
    }

    const emailAtivo = Boolean(notificacao?.ativa && notificacao.email?.ativo);
    if (!emailAtivo) {
        registar('Notificação email', 'IGNORADO', 'o email não está ativo no config.json (notificacao.email.ativo)');
    } else if (!env[VARIAVEL_CHAVE]) {
        // B1: com o email ativo a chave tem de existir sempre, para o go/no-go de T-60 a exigir.
        registar('Notificação email', 'FALHA', `o email está ativo mas falta ${VARIAVEL_CHAVE} no .env`);
    } else if (!testarEmail) {
        registar('Notificação email', 'IGNORADO', 'executa com --email para enviar um email de teste');
    } else {
        const ok = await enviarEmail(config, 'Teste preflight sniper', 'Email de teste do comando preflight.', log, fetchImpl, env);
        registar('Notificação email', ok ? 'OK' : 'FALHA', ok ? `email enviado para ${notificacao.email.para}` : 'pedido falhou');
    }
}

/**
 * R545: o que falta e custa a inscrição (a UC não aparece, a 1.ª opção não existe, ou nenhuma opção de um tipo de aula existe) e o que só é uma reserva a menos.
 * @param {{ uc: string, existe: boolean, turmas: { codigo: string, existe: boolean }[] }[]} resultados @param {any[]} ucs as do config
 */
function faltasDoLogin(resultados, ucs) {
    /** @type {{ texto: string, grave: boolean }[]} */
    const faltas = [];
    for (const r of resultados) {
        if (!r.existe) { faltas.push({ texto: `UC ${r.uc}`, grave: true }); continue; }
        const ausentes = new Set(r.turmas.filter(t => !t.existe).map(t => t.codigo));
        const grupos = perfisDaUC(ucs.find(u => u.nome === r.uc));
        for (const codigo of ausentes) {
            const grave = grupos.some(({ opcoes }) => opcoes.includes(codigo) && (opcoes[0] === codigo || opcoes.every((/** @type {string} */ o) => ausentes.has(o))));
            faltas.push({ texto: `${r.uc}: turma ${codigo}`, grave });
        }
    }
    return faltas;
}

async function main(args = process.argv.slice(2), env = process.env) {
    const verificarLogin = args.includes('--login');
    const testarNtfy = args.includes('--ntfy');
    const testarEmail = args.includes('--email');
    /** @type {{ nome: string, estado: string, detalhe: string }[]} */
    const verificacoes = [];
    let loginRecusado = false;
    const registar = (/** @type {string} */ nome, /** @type {string} */ estado, detalhe = '') => {
        verificacoes.push({ nome, estado, detalhe });
        console.log(`[${estado}] ${nome}${detalhe ? ` — ${detalhe}` : ''}`);
    };

    let config;
    try {
        config = selecionarUCs(lerConfig(), env[VARIAVEL_DAS_UCS]); // R545: o agendador verifica só as UCs da abertura que está a preparar
        registar('Configuração', 'OK', `${contar(config.unidadesCurriculares.length, 'UC')}, sem placeholders; ficheiro ${caminhoConfig()}`);
    } catch (err) {
        registar('Configuração', 'FALHA', /** @type {Error} */ (err).message);
        return 1;
    }

    const credenciais = verificarAmbiente(env);
    registar('Credenciais', credenciais.utilizador && credenciais.password ? 'OK' : 'FALHA', 'utilizador e palavra-passe definidos no .env');

    try {
        const stats = fs.statfsSync(process.cwd());
        const livresMb = Math.floor(stats.bavail * stats.bsize / 1024 / 1024);
        const minimoMb = Number(env.PREFLIGHT_DISK_MIN_MB) || 100;
        registar('Espaço em disco', livresMb >= minimoMb ? 'OK' : 'FALHA', `${livresMb} MB livres; mínimo ${minimoMb} MB`);
    } catch (err) {
        registar('Espaço em disco', 'AVISO', /** @type {Error} */ (err).message);
    }

    const base = env.MOCK_BASE_URL || 'https://inforestudante.uc.pt/nonio/';
    const relogio = await sincronizarRelogioServidor(base);
    registar('Relógio do servidor', relogio.sincronizado ? 'OK' : 'AVISO', relogio.sincronizado ? `offset ${relogio.offsetMs} ms ± ${relogio.incertezaMs} ms` : relogio.motivo);

    if (verificarLogin) {
        if (!credenciais.utilizador || !credenciais.password) {
            registar('Login real e turmas', 'FALHA', 'preenche INFORESTUDANTE_USER e INFORESTUDANTE_PASS');
        } else {
            try {
                const resultados = await testarLoginReal(config, env);
                for (const uc of resultados) {
                    console.log(`    ${uc.uc}: coluna "Turmas" da lista = ${uc.naLista === null || uc.naLista === undefined ? 'não foi possível ler' : JSON.stringify(uc.naLista)}`);
                }
                const faltas = faltasDoLogin(resultados, config.unidadesCurriculares);
                const lista = faltas.map(f => f.texto).join('; ');
                if (faltas.some(f => f.grave)) registar('Login real e turmas', 'FALHA', `não encontradas: ${lista}`);
                else if (faltas.length) registar('Login real e turmas', 'AVISO', `opções de reserva que não existem: ${lista}`);
                else registar('Login real e turmas', 'OK', 'login, UCs e códigos encontrados');
            } catch (err) {
                loginRecusado = loginFoiRecusado(err);
                registar('Login real e turmas', 'FALHA', /** @type {Error} */ (err).message);
            }
        }
    } else {
        registar('Login real e turmas', 'IGNORADO', 'executa com --login para aceder ao InforEstudante');
    }

    await testarCanaisAlerta({ config, testarNtfy, testarEmail, env, registar, log: linha => console.log(linha) });

    // P5c-2 (D270): a vista da prontidão (`npm run prontidao`) lê estes resultados; nunca derruba o preflight.
    require('./prontidaoEstado').registarMedidasDoPreflight(verificacoes, { env });

    const falhas = verificacoes.filter(v => v.estado === 'FALHA').length;
    console.log(`\nPreflight concluído: ${falhas ? `${contar(falhas, 'falha')}` : 'sem falhas'}.`);
    return loginRecusado ? CODIGO_LOGIN_RECUSADO : falhas ? 1 : 0;
}

if (require.main === module) {
    try { require('dotenv').config(); } catch (_) { /* variáveis podem vir do ambiente */ }
    // C5.1a-3 (N2): regra 5 antes de abrir o browser com a conta.
    try { require('./lock').recusarSeAgendadorAtivo('preflight'); } catch (err) { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); }
    main().then(codigo => { process.exitCode = codigo; }).catch(err => { console.error(err); process.exitCode = 1; });
}

module.exports = { faltasDoLogin, verificarAmbiente, testarLoginReal, testarCanaisAlerta, main };
