'use strict';
/**
 * R535: `npm run ensaio-geral`. Uma entrada na conta, uma leitura (só leitura) e a resposta: PRONTO, ou o que falta e como se resolve.
 * Nunca clica em «Gravar», não toca no `config.json` nem no `config.proposto.json`; a única coisa que escreve são as medidas da prontidão.
 * Recusa com o agendador ativo (regra 5). Camada fina sobre `src/ensaioGeral.js`. Sai com 0 (pronto), 1 (falta) ou 2 (por confirmar).
 */
const fs = require('node:fs');
const path = require('node:path');
const { agoraNoPortal } = require('./situacao');
const { avaliarEnsaioGeral } = require('./ensaioGeral');
const { reunirEntradas, codigoDeSaida } = require('./prontidao-cli');
const { guardarMedida, medidaDasCadeias } = require('./prontidaoEstado');

const SINAL = { verde: '✓', amarelo: '!', vermelho: '✗', 'por-ver': '?' };

/** A primeira linha de um erro, sem endereços (podem levar `args` da sessão). @param {unknown} err */
const textoDoErro = err => String(/** @type {Error} */ (err)?.message ?? err).split('\n')[0].replace(/https?:\/\/[^\s"'»)]+/g, '(endereço)').trim();

/** R553: a proposta do iA que ficou ao lado da configuração, ou `null`. Só se lê. @param {string} [config] @returns {any} */
function lerPropostaGuardada(config = require('./config').caminhoConfig()) {
    try { return JSON.parse(fs.readFileSync(path.join(path.dirname(config), 'config.proposto.json'), 'utf8')); } catch (_) { return null; }
}

/** R553: a falta da configuração em palavras, com o que há guardado. @param {any} proposta @param {Date} agora */
function semConfiguracao(proposta, agora) {
    if (!proposta) return 'ainda não tens uma';
    const dia = String(proposta.diaExecucao ?? '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(dia) && dia < agoraNoPortal(agora).slice(0, 10)) return `ainda não tens uma; a proposta que está guardada é para ${dia.split('-').reverse().join('/')}, que já passou`;
    return 'ainda não tens uma; há uma proposta guardada que ainda não aceitaste';
}

/** A leitura verdadeira: uma sessão, uma aba, uma UC de cada vez. @param {Record<string, string | undefined>} env @param {(linha: string) => void} log */
async function lerConta(env, log) {
    const { chromium } = require('playwright');
    const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
    const { fonteBrowser } = require('./fonteBrowser');
    const { lerPlataforma } = require('./lerPlataforma');
    const { SEM_IMAGENS, semCalendario } = require('./navegador');
    const { criarRitmo } = require('./ritmo');
    const browser = await chromium.launch({ headless: env.HEADLESS !== 'false', args: SEM_IMAGENS }); // R552: como a inscrição, para se ensaiar o que vai correr
    try {
        const page = await (await semCalendario(await browser.newContext())).newPage();
        criarRitmo({ baseUrl: env.MOCK_BASE_URL || 'https://inforestudante.uc.pt', log }).ligar(page);
        log('A entrar na tua conta...');
        const entrar = async () => { await loginAutomatico(page, env.INFORESTUDANTE_USER, env.INFORESTUDANTE_PASS); await irParaListaDeInscricoes(page); };
        await entrar();
        log('A ler as tuas UCs...');
        return await lerPlataforma({ fonte: fonteBrowser(page, { log, renovar: entrar }) });
    } finally {
        await browser.close();
    }
}

/** @param {ReturnType<typeof avaliarEnsaioGeral>} r @returns {string[]} */
function linhasDoEnsaioGeral(r) {
    const linhas = ['', 'Ensaio geral', ''];
    for (const i of r.itens) linhas.push(`${SINAL[i.estado]} ${i.titulo}: ${i.detalhe}`);
    if (r.escolhas.length) {
        linhas.push('', 'O que o iA escolhia hoje (compara duas ou três com o site):');
        for (const e of r.escolhas) linhas.push(`    ${e.uc}: ${e.codigo}, ${e.horario ?? 'sem horário'}, vagas ${e.vagas ?? '?'}${e.nota ? ` (${e.nota})` : ''}`);
    }
    const lista = (/** @type {string} */ titulo, /** @type {string} */ estado) => {
        const itens = r.itens.filter(i => i.estado === estado);
        if (itens.length) linhas.push('', titulo, ...itens.map((i, n) => `  ${n + 1}. ${i.titulo}: ${i.fazer || i.detalhe}`));
    };
    lista('FALTA resolver:', 'vermelho');
    lista('Por confirmar:', 'por-ver');
    lista('Avisos, que não impedem:', 'amarelo');
    linhas.push('', r.veredicto === 'go' ? 'PRONTO para a hora H.' : r.veredicto === 'no-go' ? 'Ainda não estás pronto: resolve o que falta e repete.' : 'Não há nada a falhar, mas há coisas que ainda não se podem confirmar.', 'Nada foi gravado na tua conta.');
    return linhas;
}

/**
 * @param {{ env?: Record<string, string | undefined>, agora?: () => Date, escrever?: (linha: string) => void, lerConfig?: () => any, lerProposta?: () => any, entradas?: () => Promise<any>,
 *   ler?: () => Promise<import('./lerPlataforma').ResultadoDaLeitura>, guardar?: (chave: string, dados: any) => void }} [dep]
 */
async function correr({ env = process.env, agora = () => new Date(), escrever = console.log, lerConfig = () => require('./config').lerConfig(), lerProposta = lerPropostaGuardada, entradas: reunir = () => reunirEntradas({ env }),
    ler = () => lerConta(env, escrever), guardar = (k, d) => guardarMedida(k, d) } = {}) {
    let config = /** @type {any} */ (null);
    let erroDoConfig = '';
    let calendarioIcs;
    try { config = lerConfig(); } catch (err) {
        const mensagem = String(/** @type {Error} */ (err).message);
        erroDoConfig = /PREENCHER/.test(mensagem) ? 'o `config.json` ainda tem campos por preencher' : /ENOENT/.test(mensagem) ? semConfiguracao(lerProposta(), agora()) : textoDoErro(err);
    }
    const nomeDoCalendario = config?.preferenciasHorario?.calendarioIcs;
    if (nomeDoCalendario) {
        const lido = require('./calendarioIcs').lerCalendario(nomeDoCalendario);
        if (lido.estado === 'ok') calendarioIcs = lido.texto;
        else { config = null; erroDoConfig = `o calendário do config não se lê: ${lido.motivo}`; } // sem ele a proposta ignorava as tuas horas ocupadas
    }
    const entradas = await reunir();
    /** @type {import('./lerPlataforma').ResultadoDaLeitura | null} */
    let leitura = null;
    if (entradas.ambiente?.utilizador && entradas.ambiente?.password) {
        try { leitura = await ler(); } catch (err) { leitura = { estado: 'falhou', motivo: textoDoErro(err), lidoEm: agora().toISOString(), retrato: null }; }
    } else escrever('Faltam o utilizador e a palavra-passe.');

    const r = avaliarEnsaioGeral({ agora: agora(), config, erroDoConfig, entradas, leitura, calendarioIcs });
    for (const linha of linhasDoEnsaioGeral(r)) escrever(linha);

    if (leitura?.estado === 'completo' && !env.MOCK_BASE_URL) { // contra o mock não se guarda nada: não é a plataforma
        /** @type {[string, any][]} */
        const medidas = [['sessao', { valida: true }]];
        if (r.medidas.cadeias) medidas.push(['cadeias', medidaDasCadeias(r.medidas.cadeias)]);
        if (typeof r.medidas.bate === 'boolean') medidas.push(['proposta', { bate: r.medidas.bate }]);
        for (const [chave, dados] of medidas) {
            try { guardar(chave, dados); } catch (err) { escrever(`Aviso: ficou por guardar a medida «${chave}» para a prontidão: ${textoDoErro(err)}`); }
        }
    }
    return codigoDeSaida(r.veredicto);
}

if (require.main === module) {
    require('dotenv').config();
    try { require('./lock').recusarSeAgendadorAtivo('ensaio-geral'); } catch (err) { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); }
    correr().then(codigo => { process.exitCode = codigo; }, err => { console.error('Erro:', textoDoErro(err)); process.exitCode = 1; });
}

module.exports = { correr, lerConta, lerPropostaGuardada, linhasDoEnsaioGeral, textoDoErro };
