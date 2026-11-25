const fs = require('node:fs');
const { lerConfig } = require('./config');
const { sincronizarRelogioServidor } = require('./relogio');
const { enviarPush } = require('./notificacoes');

function verificarAmbiente(env = process.env) {
    return {
        utilizador: Boolean(env.INFORESTUDANTE_USER?.trim()),
        password: Boolean(env.INFORESTUDANTE_PASS?.trim())
    };
}

async function testarLoginReal(config, env = process.env) {
    const { chromium } = require('playwright');
    const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
    const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes, linhasDaTurma, turmasNaLista } = require('./nucleo');
    const base = env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    const browser = await chromium.launch({ headless: true });
    try {
        const context = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const page = await context.newPage();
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

async function main(args = process.argv.slice(2), env = process.env) {
    const verificarLogin = args.includes('--login');
    const testarNtfy = args.includes('--ntfy');
    const verificacoes = [];
    const registar = (nome, estado, detalhe = '') => {
        verificacoes.push({ nome, estado, detalhe });
        console.log(`[${estado}] ${nome}${detalhe ? ` — ${detalhe}` : ''}`);
    };

    let config;
    try {
        config = lerConfig('./config.json');
        registar('Configuração', 'OK', `${config.unidadesCurriculares.length} UC(s), sem placeholders`);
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
    registar('Relógio do servidor', relogio.sincronizado ? 'OK' : 'AVISO', relogio.sincronizado ? `offset ${relogio.offsetMs} ms` : relogio.motivo);

    if (verificarLogin) {
        if (!credenciais.utilizador || !credenciais.password) {
            registar('Login real e turmas', 'FALHA', 'preenche INFORESTUDANTE_USER e INFORESTUDANTE_PASS');
        } else {
            try {
                const resultados = await testarLoginReal(config, env);
                for (const uc of resultados) {
                    console.log(`    ${uc.uc}: coluna "Turmas" da lista = ${uc.naLista === null || uc.naLista === undefined ? 'não consegui ler' : JSON.stringify(uc.naLista)}`);
                }
                const ausentes = resultados.flatMap(uc => [
                    ...(!uc.existe ? [`UC ${uc.uc}`] : []),
                    ...uc.turmas.filter(t => !t.existe).map(t => `${uc.uc}: turma ${t.codigo}`)
                ]);
                registar('Login real e turmas', ausentes.length ? 'FALHA' : 'OK', ausentes.length ? `não encontradas: ${ausentes.join('; ')}` : 'login, UCs e códigos encontrados');
            } catch (err) {
                registar('Login real e turmas', 'FALHA', /** @type {Error} */ (err).message);
            }
        }
    } else {
        registar('Login real e turmas', 'IGNORADO', 'executa com --login para aceder ao InforEstudante');
    }

    if (testarNtfy && config.notificacao?.ativa) {
        const ok = await enviarPush(config, 'Teste preflight InforEstudante', 'Notificação de teste do comando preflight.', linha => console.log(linha));
        registar('Notificação ntfy', ok ? 'OK' : 'FALHA', ok ? 'push enviado' : 'pedido falhou');
    } else {
        registar('Notificação ntfy', 'IGNORADO', config.notificacao?.ativa ? 'executa com --ntfy para enviar uma notificação de teste' : 'ntfy não está ativa no config.json');
    }

    const falhas = verificacoes.filter(v => v.estado === 'FALHA').length;
    console.log(`\nPreflight concluído: ${falhas ? `${falhas} falha(s)` : 'sem falhas'}.`);
    return falhas ? 1 : 0;
}

if (require.main === module) {
    try { require('dotenv').config(); } catch (_) { /* variáveis podem vir do ambiente */ }
    main().then(codigo => { process.exitCode = codigo; }).catch(err => { console.error(err); process.exitCode = 1; });
}

module.exports = { verificarAmbiente, testarLoginReal, main };
