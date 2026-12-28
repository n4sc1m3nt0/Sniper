require('dotenv').config();
const fs = require('node:fs');
const { chromium } = require('playwright');
const { lerConfig } = require('./config');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes } = require('./nucleo');
const { enviarPushSemAguardar } = require('./notificacoes');
const { limitarIntervaloSegundos, consultarDisponibilidade, transicoesDeVagas } = require('./vigiaCore');
const { recusarSeAgendadorAtivo } = require('./lock');
const { acompanhar } = require('./aoVivo');

/**
 * @param {{ intervaloSegundos?: number, duracaoMinutos?: number, umaVez?: boolean }} [opcoes]
 * @param {{ saida?: (mensagem: string) => void, avisar?: (config: any, titulo: string, corpo: string, log?: (mensagem: string) => void) => void }} [injetados]
 *   a saída e o aviso são injetados (princípio 7); só a camada fina em baixo escreve no terminal
 */
async function vigiar({ intervaloSegundos = 60, duracaoMinutos = 60, umaVez = false } = {}, { saida = console.log, avisar = enviarPushSemAguardar } = {}) {
    recusarSeAgendadorAtivo('vigia');
    if (!umaVez && (!Number.isFinite(duracaoMinutos) || duracaoMinutos <= 0)) {
        throw new Error('A duração do modo vigia tem de ser um número positivo de minutos.');
    }
    const config = lerConfig();
    if (!process.env.INFORESTUDANTE_USER || !process.env.INFORESTUDANTE_PASS) throw new Error('Preenche as credenciais no .env antes de iniciar o modo vigia.');
    const intervaloMs = limitarIntervaloSegundos(intervaloSegundos) * 1000;
    const limite = Date.now() + duracaoMinutos * 60_000;
    const base = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    const abertas = new Set();
    try {
        const contexto = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const page = acompanhar(await contexto.newPage(), 'vigia');
        await navegarComRetries(page, `${base}/nonio/`, saida);
        if (page.url().toLowerCase().includes('login')) await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
        await irParaListaDeInscricoes(page);

        saida(`Modo vigia iniciado; intervalo ${intervaloMs / 1000} s; não submete inscrições.`);
        do {
            for (const uc of config.unidadesCurriculares) {
                await garantirNaListaDeInscricoes(page, saida);
                if (!(await entrarNaPaginaDaUC(page, uc, saida))) {
                    saida(`[${uc.nome}] UC não encontrada nesta verificação.`);
                    continue;
                }
                const disponiveis = await consultarDisponibilidade(page, uc);
                const novas = new Set(transicoesDeVagas(abertas, uc.nome, disponiveis));
                for (const codigo of disponiveis) {
                    saida(`[${uc.nome}] Vaga disponível em ${codigo}.`);
                    if (novas.has(codigo)) {
                        avisar(config, `Vaga disponível: ${uc.nome}`, `A turma ${codigo} está disponível. O modo vigia não submete a inscrição.`, saida);
                    }
                }
            }
            if (umaVez || Date.now() >= limite) break;
            await new Promise(resolve => setTimeout(resolve, Math.min(intervaloMs, limite - Date.now())));
        } while (Date.now() < limite);
        saida('Modo vigia terminado. Nenhuma inscrição foi submetida.');
    } finally {
        await browser.close();
    }
}

if (require.main === module) {
    const args = process.argv.slice(2);
    /**
     * @param {string} chave
     * @param {number} padrao
     */
    const obter = (chave, padrao) => {
        const i = args.indexOf(chave);
        return i >= 0 ? Number(args[i + 1]) : padrao;
    };
    vigiar({ intervaloSegundos: obter('--intervalo-segundos', 60), duracaoMinutos: obter('--duracao-minutos', 60), umaVez: args.includes('--uma-vez') })
        .catch(err => { console.error(`Erro no modo vigia: ${err.message}`); process.exitCode = 1; });
}

module.exports = { vigiar };
