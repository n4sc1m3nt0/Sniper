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
const { classificarEstadoPagina, linhasDaTurma, regexTextoIsolado } = require('./nucleo');
const { linhasPelaColunaTurma, caixasPelaColunaInscrever, idsDaLinha } = require('./segundoCaminho');
const { lerDatasDaLista } = require('./datasLista');
const { momentosPorUC } = require('./config');
const { instanteDeCoimbra } = require('./ciclos');
const { comLimite } = require('./limite');
const { acompanhar } = require('./aoVivo');

const HORA_MS = 60 * 60_000;
const DIA_MS = 24 * HORA_MS;
/** R547: uma leitura presa (um pedido que o site aceita e nunca responde) não pode prender o agendador. */
const LEITURA_MAXIMA_MS = 5 * 60_000;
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
    'pagina-nao-abriu': 'a página da UC não abriu',
    'data-diferente': 'a data de abertura no site é',
    'ja-aberta': 'as inscrições já estão abertas, antes da hora H que tens marcada'
};
const SOBRE_A_DATA = new Set(['data-diferente', 'ja-aberta']);

/**
 * @typedef {{ turma?: string, motivo: string, detalhe?: string }} ProblemaDaPagina
 * @typedef {ProblemaDaPagina & { indice: number, nome: string }} ProblemaDaVigia
 */

/** @param {{ indice: number, nome?: string, turma?: string, motivo: string, detalhe?: string }} p */
const textoDoProblema = p => `UC ${p.indice + 1}${p.turma ? ` ${p.turma}` : ''}: ${FRASES[p.motivo] ?? p.motivo}${p.detalhe ? ` ${p.detalhe}` : ''}`;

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

/** «15-02-2027 às 11:00» @param {string} dia @param {string} hora */
const porExtenso = (dia, hora) => `${dia.split('-').reverse().join('-')} às ${hora.slice(0, 5)}`;

/**
 * R547: as UCs em que a data de abertura da lista do site não é a do config. Só conta uma data do site que ainda está para vir: uma que passou é de outra
 * fase, e uma célula vazia é «ainda sem data». Só diz; nunca muda o config (a hora H é do dono).
 * @param {string} html a lista de inscrições @param {any} config @param {number} agoraMs @param {string[] | null} [nomes] só estas UCs
 * @returns {ProblemaDaVigia[]}
 */
function datasQueMudaram(html, config, agoraMs, nomes = null) {
    const { ucs } = lerDatasDaLista(html);
    /** @type {ProblemaDaVigia[]} */
    const problemas = [];
    for (const [indice, { nome, dia, hora }] of momentosPorUC(config).entries()) {
        if ((nomes && !nomes.includes(nome)) || !dia || !hora) continue;
        const inicio = ucs.find(u => regexTextoIsolado(nome).test(u.nome))?.inicio; // o mesmo critério com que o bot acha a UC na lista
        if (!inicio || (inicio.dia === dia && inicio.hora === hora.slice(0, 5))) continue;
        if ((instanteDeCoimbra(inicio.dia, inicio.hora)?.getTime() ?? 0) <= agoraMs) continue;
        problemas.push({ indice, nome, motivo: 'data-diferente', detalhe: `${porExtenso(inicio.dia, inicio.hora)}, e tu tens ${porExtenso(dia, hora)}` });
    }
    return problemas;
}

/** A hora H desta UC ainda está para vir? @param {any} config @param {string} nome @param {number} agoraMs */
function porAbrir(config, nome, agoraMs) {
    const m = momentosPorUC(config).find(x => x.nome === nome);
    return Boolean(m?.dia && m.hora && (instanteDeCoimbra(m.dia, m.hora)?.getTime() ?? 0) > agoraMs);
}

/** Quanto esperar depois de `falhas` leituras falhadas seguidas: 1 h, 2 h, 4 h… até um dia. Uma palavra-passe recusada só se repete no dia seguinte. */
const pausaDaVigia = (/** @type {number} */ falhas, /** @type {boolean} */ recusado) => (recusado ? DIA_MS : Math.min(DIA_MS, HORA_MS * 2 ** (falhas - 1)));

/**
 * Espera até `ateMs` (T-65) e, de D-14 até 2 h antes disso, corre `vigiar` uma vez por dia (a 1.ª logo que possível). Avisa só os problemas
 * novos em relação à última leitura que correu bem; uma leitura que falha não apaga o que se sabia. Não espera ela própria até `ateMs`:
 * quem a chama continua a espera (os pontos de controlo).
 * R547: uma leitura que falha repete-se mais cedo, avisa à segunda seguida (logo à primeira, se foi a palavra-passe), e nunca prende a espera.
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
    let falhas = 0;
    /** @type {'' | 'site' | 'login'} o que já se avisou desta avaria */
    let avisado = '';
    while (proxima <= fim) {
        if (agora() < proxima) await esperarAte(proxima);
        const inicio = agora();
        try {
            const problemas = await comLimite(vigiar(), LEITURA_MAXIMA_MS + 30_000, 'a leitura da vigia diária');
            leituras++;
            falhas = 0;
            const porChave = new Map(problemas.map(p => [`${p.indice}|${p.turma ?? ''}|${p.motivo}|${p.detalhe ?? ''}`, p]));
            const novos = [...porChave].filter(([chave]) => !conhecidos.has(chave)).map(([, p]) => p);
            conhecidos = new Set(porChave.keys());
            if (!problemas.length) log('Vigia diária: o bot entende as páginas de todas as UCs do ciclo.');
            for (const p of problemas) log(`Vigia diária: ${p.nome} — ${textoDoProblema(p)}${novos.includes(p) ? ' (novo)' : ''}.`);
            if (avisado) await avisar('sniper: o site voltou a responder', 'A vigia diária voltou a funcionar. Não precisas de fazer nada.');
            avisado = '';
            const datas = novos.filter(p => SOBRE_A_DATA.has(p.motivo));
            const outros = novos.filter(p => !SOBRE_A_DATA.has(p.motivo));
            if (datas.length) await avisar('sniper: confirma a data das inscrições', `${datas.map(textoDoProblema).join('\n')}\nVê no InforEstudante. Se a data mudou, muda-a no sniper e volta a ligar o agendador: a tua hora H não muda sozinha.`);
            if (outros.length) await avisar(`sniper: o site mudou? (vigia diária)`, `${outros.map(textoDoProblema).join('\n')}\nVê o registo do agendador; faltam dias para a hora H.`);
            proxima = inicio + DIA_MS;
        } catch (err) {
            falhas++;
            const { message } = /** @type {Error} */ (err);
            const recusado = require('./login').loginFoiRecusado(err); // só aqui: o endereço do site fica decidido quando o módulo se carrega
            const pausa = pausaDaVigia(falhas, recusado);
            log(`Vigia diária: a leitura falhou (${message}); nova tentativa daqui a ${pausa / HORA_MS} h.`);
            if (recusado && avisado !== 'login') {
                avisado = 'login';
                await avisar('sniper: o site recusou a tua palavra-passe', 'Corrige-a no sniper, em Configurações, antes da hora H: o sniper volta a experimentá-la amanhã.');
            } else if (!recusado && falhas >= 2 && !avisado) {
                avisado = 'site';
                await avisar('sniper: sem acesso ao site', `Já falhou ${falhas} vezes seguidas (${message.split('\n')[0].slice(0, 160)}). O sniper continua a tentar; se isto durar, abre o sniper e vê o registo do agendador.`);
            }
            proxima = inicio + pausa;
        }
    }
    return leituras;
}

/**
 * A leitura com o browser, para o agendador: login (ou a sessão guardada), a lista, e a página de cada UC do ciclo, uma de cada vez.
 * @param {any} config o config inteiro (a posição de cada UC nele é a que vai no push)
 * @param {{ nomes?: string[] | null, env?: Record<string, string | undefined>, log?: (linha: string) => void, limiteMs?: number }} [opcoes] `nomes`: só as UCs do ciclo;
 *   `limiteMs` (R547): passado este tempo fecha-se o browser e a leitura falha
 * @returns {Promise<ProblemaDaVigia[]>}
 */
async function vigiarComBrowser(config, { nomes = null, env = process.env, log = () => {}, limiteMs = LEITURA_MAXIMA_MS } = {}) {
    const fs = require('node:fs');
    const { chromium } = require('playwright');
    const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
    const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes } = require('./nucleo');
    const base = env.MOCK_BASE_URL ? env.MOCK_BASE_URL.replace(/\/nonio\/?$/, '') : 'https://inforestudante.uc.pt';
    const browser = await chromium.launch({ headless: env.HEADLESS !== 'false' });
    const ler = async () => {
        const contexto = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const page = acompanhar(await contexto.newPage(), 'vigia diária'); // uma sessão, uma aba (regra 5)
        await navegarComRetries(page, `${base}/nonio/`, () => {});
        if (page.url().toLowerCase().includes('login')) await loginAutomatico(page, env.INFORESTUDANTE_USER, env.INFORESTUDANTE_PASS);
        await irParaListaDeInscricoes(page);
        const problemas = datasQueMudaram(await page.content(), config, Date.now(), nomes);
        for (const [indice, uc] of config.unidadesCurriculares.entries()) {
            if (nomes && !nomes.includes(uc.nome)) continue;
            const abrir = async () => { await garantirNaListaDeInscricoes(page, () => {}); return entrarNaPaginaDaUC(page, uc, () => {}); };
            if (!(await abrir())) { problemas.push({ indice, nome: uc.nome, motivo: 'pagina-nao-abriu' }); continue; }
            const { estado, problemas: daPagina } = await verificarContratoDaUC(page, uc);
            log(`Vigia diária: ${uc.nome} — página ${estado}.`);
            for (const p of daPagina) problemas.push({ indice, nome: uc.nome, ...p });
            // R547: já abriu, e a hora H ainda está para vir. Confirma-se com uma segunda leitura, para uma página mal lida não dar um falso alarme.
            if (estado === 'inscricoes_abertas' && porAbrir(config, uc.nome, Date.now()) && await abrir() && await classificarEstadoPagina(page) === 'inscricoes_abertas') {
                problemas.push({ indice, nome: uc.nome, motivo: 'ja-aberta' });
            }
        }
        return problemas;
    };
    try {
        return await comLimite(ler(), limiteMs, 'a leitura da vigia diária');
    } finally {
        await comLimite(browser.close(), 10_000, 'fechar o browser').catch(() => {});
    }
}

module.exports = { verificarContratoDaUC, esperarComVigiaDiaria, vigiarComBrowser, datasQueMudaram, textoDoProblema, turmasDaUC, DIA_MS, INICIO_DIAS, MARGEM_MS };
