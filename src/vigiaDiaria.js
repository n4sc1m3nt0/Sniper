'use strict';
/**
 * C3 (decisão 10 da R440): a vigia diária do site, só de leitura, desde D-14. O agendador, enquanto espera pela hora, lê uma vez por dia
 * a página de cada UC do ciclo e verifica o contrato com o bot: cada turma do config aparece uma vez pelo caminho principal (1.ª célula),
 * e, com as inscrições abertas, a sua caixa «inscrever» está lá e tem o id do horário. Quando algo muda, avisa por push com dias de
 * folga, em vez de o bot o descobrir em T-60 ou à hora H.
 *
 * Só leitura: entra na lista e nas páginas das UCs, nunca marca uma caixa nem clica em «Gravar». Corre dentro do processo do agendador
 * (a mesma sessão da conta, regra 5), só quando faltam mais de 2 h para T-65; `VIGIA_DIARIA=false` desliga-a.
 * O push não leva o nome da UC (D256: passa por um servidor de terceiros), só a posição no config, a turma e o motivo; o nome fica no registo.
 */
const { classificarEstadoPagina, linhasDaTurma } = require('./nucleo');
const { linhasPelaColunaTurma, caixasPelaColunaInscrever, idsDaLinha } = require('./segundoCaminho');

const DIA_MS = 24 * 60 * 60_000;
const INICIO_DIAS = 14;
const MARGEM_MS = 2 * 60 * 60_000;

/** @type {Record<string, string>} */
const FRASES = {
    'turma-nao-encontrada': 'a turma não aparece na página',
    'turma-ambigua': 'a turma aparece mais de uma vez',
    'turma-so-pela-coluna': 'o código saiu da 1.ª coluna (o bot ainda a acha pela coluna «Turma»)',
    'caixa-so-pela-coluna': 'a caixa mudou de nome (o bot ainda a acha pela coluna «Inscrever»)',
    'caixa-nao-encontrada': 'inscrições abertas, mas a turma não tem caixa nem «Sem vagas»',
    'caixas-a-mais': 'mais de uma caixa «inscrever» na linha',
    'ids-discordam': 'a caixa tem o id de outra turma',
    'pagina-nao-abriu': 'a página da UC não abriu'
};

/**
 * @typedef {{ turma?: string, motivo: string }} ProblemaDaPagina
 * @typedef {ProblemaDaPagina & { indice: number, nome: string }} ProblemaDaVigia
 */

/** @param {{ indice: number, nome?: string, turma?: string, motivo: string }} p */
const textoDoProblema = p => `UC ${p.indice + 1}${p.turma ? ` ${p.turma}` : ''}: ${FRASES[p.motivo] ?? p.motivo}`;

/** Os códigos de turma de uma UC do config (opções ou perfis), sem repetidos. @param {any} uc @returns {string[]} */
function turmasDaUC(uc) {
    const listas = uc?.perfis && typeof uc.perfis === 'object' ? Object.values(uc.perfis) : [uc?.opcoes ?? []];
    return [...new Set(listas.flat().filter(c => typeof c === 'string' && c !== ''))];
}

/**
 * O contrato de uma página de UC já aberta: devolve o estado e os problemas (vazio quando o bot entende tudo).
 * @param {any} page
 * @param {any} uc
 * @returns {Promise<{ estado: string, problemas: ProblemaDaPagina[] }>}
 */
async function verificarContratoDaUC(page, uc) {
    const estado = await classificarEstadoPagina(page);
    const aberta = estado === 'inscricoes_abertas';
    /** @type {ProblemaDaPagina[]} */
    const problemas = [];
    for (const turma of turmasDaUC(uc)) {
        let linhas = await linhasDaTurma(page, turma);
        if (linhas.length === 0) {
            linhas = await linhasPelaColunaTurma(page, turma);
            if (linhas.length === 1) problemas.push({ turma, motivo: 'turma-so-pela-coluna' });
        }
        if (linhas.length === 0) { problemas.push({ turma, motivo: 'turma-nao-encontrada' }); continue; }
        if (linhas.length > 1) { problemas.push({ turma, motivo: 'turma-ambigua' }); continue; }
        if (!aberta) continue;

        const linha = linhas[0];
        let caixas = linha.locator('input[name="inscrever"]');
        let total = await caixas.count();
        if (total === 0) {
            const pelaColuna = await caixasPelaColunaInscrever(linha);
            if (pelaColuna && (await pelaColuna.caixas.count()) === 1) {
                caixas = pelaColuna.caixas;
                total = 1;
                problemas.push({ turma, motivo: 'caixa-so-pela-coluna' });
            }
        }
        if (total > 1) { problemas.push({ turma, motivo: 'caixas-a-mais' }); continue; }
        if (total === 0) {
            const texto = String(await linha.innerText().catch(() => ''));
            if (!/sem vagas/i.test(texto)) problemas.push({ turma, motivo: 'caixa-nao-encontrada' });
            continue;
        }
        if ((await idsDaLinha(linha, caixas.first())) === 'discordam') problemas.push({ turma, motivo: 'ids-discordam' });
    }
    return { estado, problemas };
}

/**
 * Espera até `ateMs` (T-65) e, de D-14 até 2 h antes disso, corre `vigiar` uma vez por dia (a 1.ª logo que possível). Avisa só os problemas
 * novos em relação à última leitura que correu bem; uma leitura que falha não apaga o que se sabia. Não espera ela própria até `ateMs`:
 * quem a chama continua a espera (os pontos de controlo).
 * @param {{ alvoMs: number, ateMs: number, agora?: () => number, esperarAte: (ms: number) => Promise<unknown>,
 *   vigiar: () => Promise<ProblemaDaVigia[]>, avisar: (titulo: string, corpo: string) => Promise<unknown>, log?: (linha: string) => void }} opcoes
 * @returns {Promise<number>} quantas leituras correram bem
 */
async function esperarComVigiaDiaria({ alvoMs, ateMs, agora = Date.now, esperarAte, vigiar, avisar, log = () => {} }) {
    const fim = ateMs - MARGEM_MS;
    let proxima = Math.max(agora(), alvoMs - INICIO_DIAS * DIA_MS);
    /** @type {Set<string>} */
    let conhecidos = new Set();
    let leituras = 0;
    while (proxima <= fim) {
        if (agora() < proxima) await esperarAte(proxima);
        const inicio = agora();
        try {
            const problemas = await vigiar();
            leituras++;
            const porChave = new Map(problemas.map(p => [`${p.indice}|${p.turma ?? ''}|${p.motivo}`, p]));
            const novos = [...porChave].filter(([chave]) => !conhecidos.has(chave)).map(([, p]) => p);
            conhecidos = new Set(porChave.keys());
            if (!problemas.length) log('Vigia diária: o bot entende as páginas de todas as UCs do ciclo.');
            for (const p of problemas) log(`Vigia diária: ${p.nome} — ${textoDoProblema(p)}${novos.includes(p) ? ' (novo)' : ''}.`);
            if (novos.length) {
                await avisar(`Sniper: o site mudou? (vigia diária)`, `${novos.map(textoDoProblema).join('\n')}\nVê o registo do agendador; faltam dias para a hora H.`);
            }
        } catch (err) {
            log(`Vigia diária: a leitura falhou (${/** @type {Error} */ (err).message}); tento outra vez daqui a 24 h.`);
        }
        proxima = inicio + DIA_MS;
    }
    return leituras;
}

/**
 * A leitura com o browser, para o agendador: login (ou a sessão guardada), a lista, e a página de cada UC do ciclo, uma de cada vez.
 * @param {any[]} ucs todas as UCs do config (a posição no config é a que vai no push)
 * @param {{ nomes?: string[] | null, env?: Record<string, string | undefined>, log?: (linha: string) => void }} [opcoes] `nomes`: só as UCs do ciclo
 * @returns {Promise<ProblemaDaVigia[]>}
 */
async function vigiarComBrowser(ucs, { nomes = null, env = process.env, log = () => {} } = {}) {
    const fs = require('node:fs');
    const { chromium } = require('playwright');
    const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
    const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes } = require('./nucleo');
    const base = env.MOCK_BASE_URL ? env.MOCK_BASE_URL.replace(/\/nonio\/?$/, '') : 'https://inforestudante.uc.pt';
    const browser = await chromium.launch({ headless: env.HEADLESS !== 'false' });
    try {
        const contexto = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const page = await contexto.newPage(); // uma sessão, uma aba (regra 5)
        await navegarComRetries(page, `${base}/nonio/`, () => {});
        if (page.url().toLowerCase().includes('login')) await loginAutomatico(page, env.INFORESTUDANTE_USER, env.INFORESTUDANTE_PASS);
        await irParaListaDeInscricoes(page);
        /** @type {ProblemaDaVigia[]} */
        const problemas = [];
        for (const [indice, uc] of ucs.entries()) {
            if (nomes && !nomes.includes(uc.nome)) continue;
            await garantirNaListaDeInscricoes(page, () => {});
            if (!(await entrarNaPaginaDaUC(page, uc, () => {}))) { problemas.push({ indice, nome: uc.nome, motivo: 'pagina-nao-abriu' }); continue; }
            const { estado, problemas: daPagina } = await verificarContratoDaUC(page, uc);
            log(`Vigia diária: ${uc.nome} — página ${estado}.`);
            for (const p of daPagina) problemas.push({ indice, nome: uc.nome, ...p });
        }
        return problemas;
    } finally {
        await browser.close();
    }
}

module.exports = { verificarContratoDaUC, esperarComVigiaDiaria, vigiarComBrowser, textoDoProblema, turmasDaUC, DIA_MS, INICIO_DIAS, MARGEM_MS };
