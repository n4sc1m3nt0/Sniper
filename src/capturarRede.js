'use strict';
/**
 * SÓ LEITURA. Regista o que o browser pede ao InforEstudante e o que ele responde, para o motor em raw HTTP (D546).
 *
 *   npm run capturar-rede
 *   npm run capturar-rede -- --ucs 5
 *
 * Faz login, abre a lista e algumas cadeiras, e guarda em capturas/rede-<data>/:
 *   pedidos.json  cada pedido e resposta: cabeçalhos, estado, tempos, tamanhos (sem nenhum segredo)
 *   corpos/       as páginas e os guiões tal como saíram do servidor
 *   resumo.json   o que se concluiu (protocolo, compressão, atalhos até à lista) ou o erro
 *
 * Nunca grava: uma gravação é travada na rede (`pedidoPermitido`). A palavra-passe e os cookies nunca chegam ao disco.
 */
require('dotenv').config();
const path = require('node:path');
const https = require('node:https');
const http = require('node:http');
const tls = require('node:tls');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { escreverPrivado, garantirPastaPrivada, guardarSessao } = require('./escritaPrivada');
const { entrarNaPaginaDaUC } = require('./nucleo');
const { lerNomesDasUCs, carimbo } = require('./capturar');
const { recusarSeAgendadorAtivo } = require('./lock');
const { pedidoPermitido, camposDoCorpo, criarLimpador } = require('./redeSemSegredos');

const COM_CORPO = new Set(['document', 'xhr', 'fetch', 'script']);

/** @param {string[]} argv */
function lerArgumentos(argv) {
    const opcoes = { ucs: 3 };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--ucs') opcoes.ucs = Number(argv[++i]);
        else throw new Error(`Argumento desconhecido: ${argv[i]} (usa --ucs N)`);
    }
    if (!Number.isInteger(opcoes.ucs) || opcoes.ucs < 1 || opcoes.ucs > 20) throw new Error('--ucs tem de ser um inteiro entre 1 e 20');
    return opcoes;
}

/**
 * Liga o registo e a trava a um contexto do browser, antes de abrir páginas.
 * @param {import('playwright').BrowserContext} contexto
 * @param {{ base: string, limpador: ReturnType<typeof criarLimpador> }} opcoes
 */
async function registarRede(contexto, { base, limpador }) {
    /** @type {any[]} */ const pedidos = [];
    /** @type {{ nome: string, bytes: Buffer }[]} */ const corpos = [];
    /** @type {string[]} */ const travados = [];
    /** @type {Promise<void>[]} */ const emCurso = [];
    const casa = new URL(base).host;

    await contexto.route('**/*', rota => {
        const p = rota.request();
        if (pedidoPermitido({ metodo: p.method(), url: p.url(), base })) return rota.continue();
        travados.push(`${p.method()} ${limpador.endereco(p.url())}`);
        return rota.abort();
    });

    const anotar = async (/** @type {import('playwright').Request} */ p) => {
        const n = pedidos.length + 1;
        /** @type {any} */
        const linha = { n, em: new Date().toISOString(), metodo: p.method(), url: '', tipo: p.resourceType(), fase: registo.fase };
        pedidos.push(linha);
        const r = await p.response();
        const doPedido = limpador.cabecalhos(await p.headersArray());
        const daResposta = r ? limpador.cabecalhos(await r.headersArray()) : [];
        Object.assign(linha, { url: limpador.endereco(p.url()), campos: camposDoCorpo(p.postData()), pedido: doPedido, status: r?.status() ?? null, http: await r?.httpVersion().catch(() => null) ?? null, resposta: daResposta, tempos: p.timing(), erro: p.failure()?.errorText ?? null });
        if (!r || new URL(p.url()).host !== casa || !COM_CORPO.has(p.resourceType()) || (r.status() >= 300 && r.status() < 400)) return;
        const bytes = await r.body().catch(() => null);
        if (!bytes) return;
        const ext = p.resourceType() === 'script' ? 'js' : p.resourceType() === 'document' ? 'html' : 'txt';
        linha.corpo = `${String(n).padStart(3, '0')}-${path.basename(new URL(p.url()).pathname).replace(/[^\w.-]/g, '_') || 'raiz'}.${ext}`;
        linha.bytes = bytes.length;
        corpos.push({ nome: linha.corpo, bytes });
    };
    const guardar = (/** @type {import('playwright').Request} */ p) => { emCurso.push(anotar(p).catch(() => {})); };
    contexto.on('requestfinished', guardar);
    contexto.on('requestfailed', guardar);

    const registo = { fase: 'arranque', pedidos, corpos, travados, assentar: async () => { await Promise.all(emCurso); } };
    return registo;
}

/**
 * Vai direito a um endereço e diz se deu a lista de inscrições, e em quanto tempo.
 * @param {import('playwright').Page} page @param {string} url
 */
async function tentarAtalho(page, url) {
    const inicio = performance.now();
    const r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20_000 }).catch(() => null);
    const ms = Math.round(performance.now() - inicio);
    return { status: r?.status() ?? null, deuALista: (await lerNomesDasUCs(page).catch(() => [])).length > 0, ms };
}

/** Um GET sem sessão à página de login: o que o servidor diz da ligação e da compressão. @param {string} url @param {string} codificacao @returns {Promise<any>} */
function sondar(url, codificacao) {
    return new Promise((resolve, reject) => {
        const inicio = performance.now();
        const pedido = (url.startsWith('https:') ? https : http).get(url, { agent: false, timeout: 10_000, headers: { 'Accept-Encoding': codificacao, Connection: 'keep-alive' } }, r => {
            const primeiroMs = Math.round(performance.now() - inicio);
            let bytes = 0;
            r.on('data', d => { bytes += d.length; });
            r.on('error', reject);
            r.on('end', () => resolve({ pedida: codificacao, devolvida: r.headers['content-encoding'] ?? 'identity', bytes, primeiroMs, ligacao: r.headers.connection ?? null, keepAlive: r.headers['keep-alive'] ?? null, altSvc: r.headers['alt-svc'] ?? null, servidor: r.headers.server ?? null }));
        });
        pedido.on('timeout', () => pedido.destroy(new Error('sem resposta em 10 s')));
        pedido.on('error', reject);
    });
}

/** O protocolo que o servidor escolhe (HTTP/2 ou 1.1) e a versão do TLS. @param {string} base @returns {Promise<any>} */
function negociar(base) {
    const u = new URL(base);
    if (u.protocol !== 'https:') return Promise.resolve(null);
    return new Promise((resolve, reject) => {
        const s = tls.connect({ host: u.hostname, port: Number(u.port || 443), servername: u.hostname, ALPNProtocols: ['h2', 'http/1.1'] }, () => {
            resolve({ protocolo: s.alpnProtocol || 'http/1.1', tls: s.getProtocol(), familia: s.remoteFamily });
            s.destroy();
        });
        s.setTimeout(10_000, () => s.destroy(new Error('sem resposta em 10 s')));
        s.on('error', reject);
    });
}

/** Uma sondagem que falha diz porquê e não pára a captura. @param {() => Promise<any>} fazer */
const seDer = async fazer => { try { return await fazer(); } catch (erro) { return { erro: /** @type {Error} */ (erro).message }; } };

async function main() {
    recusarSeAgendadorAtivo('capturar-rede');
    const opcoes = lerArgumentos(process.argv.slice(2));
    const base = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    const utilizador = process.env.INFORESTUDANTE_USER, palavra = process.env.INFORESTUDANTE_PASS;
    if (!utilizador || !palavra) throw new Error('Faltam as credenciais: põe-nas nas Configurações do sniper.');
    const limpador = criarLimpador([palavra, utilizador]);

    const raiz = process.env.CAPTURAS_DIR || 'capturas';
    const pasta = path.join(raiz, `rede-${carimbo()}`);
    garantirPastaPrivada(raiz);
    garantirPastaPrivada(pasta);
    garantirPastaPrivada(path.join(pasta, 'corpos'));
    escreverPrivado(path.join(pasta, 'LEIA-ME.txt'), 'As páginas em corpos/ têm DADOS PESSOAIS (nome, número de aluno, horário). Não as envies a ninguém nem as juntes a um commit.\nA palavra-passe e os cookies foram tirados antes de escrever.\n');

    /** @type {any} */
    const resumo = { criadoEm: new Date().toISOString(), cadeiras: 0, atalhos: {}, travados: [], erro: null };
    /** @type {import('playwright').Browser | undefined} */ let browser;
    /** @type {Awaited<ReturnType<typeof registarRede>> | undefined} */ let registo;
    try {
        browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
        const contexto = await browser.newContext({ serviceWorkers: 'block' });
        registo = await registarRede(contexto, { base, limpador });
        const page = await contexto.newPage();

        registo.fase = 'login';
        console.log('A entrar na conta...');
        await loginAutomatico(page, utilizador, palavra);
        registo.fase = 'ate-a-lista';
        await irParaListaDeInscricoes(page);
        const lista = page.url();
        const nomes = await lerNomesDasUCs(page);
        if (!nomes.length) throw new Error('a lista de inscrições não tem nenhuma cadeira');

        for (const nome of nomes.slice(0, opcoes.ucs)) {
            registo.fase = 'cadeira';
            if (!(await entrarNaPaginaDaUC(page, { nome }))) throw new Error(`não abriu a cadeira n.º ${resumo.cadeiras + 1} da lista`);
            await page.waitForLoadState('networkidle').catch(() => {});
            resumo.cadeiras++;
            console.log(`  Cadeira ${resumo.cadeiras} registada.`);
            // O «Voltar» do site é um envio do formulário da inscrição: aqui vai-se direito à lista, e fica-se a saber se resulta.
            registo.fase = 'volta-a-lista';
            const volta = await tentarAtalho(page, lista);
            resumo.atalhos.daCadeiraParaALista = volta;
            if (!volta.deuALista) { await page.goto(`${base}/nonio/`, { waitUntil: 'domcontentloaded' }); await irParaListaDeInscricoes(page); }
            await page.waitForTimeout(1000);
        }

        registo.fase = 'nova-sessao';
        console.log('A ver o caminho mais curto depois de voltar a entrar...');
        await contexto.clearCookies();
        await loginAutomatico(page, utilizador, palavra);
        resumo.atalhos.doLoginParaALista = await tentarAtalho(page, lista);
        await guardarSessao(contexto); // a sessão guardada antes deixou de valer com este login
    } catch (erro) {
        resumo.erro = limpador.texto(/** @type {Error} */ (erro).message);
    } finally {
        await registo?.assentar();
        await browser?.close().catch(() => {});
    }

    const login = `${base}/nonio/security/login.do`;
    resumo.ligacao = await seDer(() => negociar(base));
    resumo.compressao = [];
    for (const codificacao of ['identity', 'gzip', 'br']) resumo.compressao.push(await seDer(() => sondar(login, codificacao)));
    resumo.travados = registo?.travados ?? [];
    // Os corpos escrevem-se só no fim, quando já se conhecem todos os cookies que é preciso tirar.
    for (const c of registo?.corpos ?? []) escreverPrivado(path.join(pasta, 'corpos', c.nome), Buffer.from(limpador.texto(c.bytes.toString('latin1')), 'latin1'));
    escreverPrivado(path.join(pasta, 'pedidos.json'), limpador.texto(JSON.stringify(registo?.pedidos ?? [], null, 2)));
    escreverPrivado(path.join(pasta, 'resumo.json'), limpador.texto(JSON.stringify(resumo, null, 2)));

    console.log(`\nCaptura em ${pasta}: ${registo?.pedidos.length ?? 0} pedidos, ${resumo.cadeiras} cadeiras.`);
    if (resumo.erro) { console.error(`Ficou a meio: ${resumo.erro}`); process.exitCode = 1; }
}

module.exports = { lerArgumentos, registarRede };

if (require.main === module) main().catch(erro => { console.error('Erro:', erro.message); process.exit(1); });
