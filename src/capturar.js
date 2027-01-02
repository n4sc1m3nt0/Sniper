/**
 * SÓ LEITURA. Guarda, para cada UC da lista de inscrições, o HTML da página,
 * um screenshot e o feed de horários tal como o servidor o devolve. Serve
 * para fazer as fixtures reais (C0.2) enquanto as páginas do 1.º semestre
 * ainda têm a coluna "Inscrever" aberta (até 30-11-2026 às 10:00).
 *
 *   npm run capturar
 *   npm run capturar -- --uc "Análise Matemática I" --semanas 12
 *
 * Nunca marca checkboxes e nunca grava: só navega pelos links "Inscrições" e
 * "Voltar". Não precisa do config.json.
 *
 * ATENÇÃO: o que fica em capturas/ tem dados pessoais (nome, número de aluno,
 * horário). A pasta está no .gitignore; não a envies
 * a ninguém. As fixtures que entram no repositório saem do anonimizador
 * (C0.2, fatia b).
 */
require('dotenv').config();
const { contar } = require('./plural');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { guardarSessao, escreverPrivado, garantirPastaPrivada } = require('./escritaPrivada');
const { navegarComRetries, entrarNaPaginaDaUC, garantirNaListaDeInscricoes, classificarEstadoPagina } = require('./nucleo');
const { obterFeedBruto } = require('./horarios');
const { recusarSeAgendadorAtivo } = require('./lock');
const { semPalavraPasse } = require('./redeSemSegredos');

const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
const PASTA_BASE = process.env.CAPTURAS_DIR || 'capturas';
const HEADLESS = process.env.HEADLESS !== 'false';
const ESPERA_MS = Number(process.env.CAPTURAR_ESPERA_MS || 3000); // tempo para o calendário carregar

/** "Análise Matemática I" -> "analise-matematica-i" @param {unknown} texto */
function slug(texto) {
    const s = String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return s || 'uc';
}

/** AAAA-MM-DD_HHMMSS, hora local. */
function carimbo(d = new Date()) {
    const p = (/** @type {number} */ n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** "Análise Matemática II *" -> "Análise Matemática II" (o asterisco marca UCs por inscrever). @param {unknown} texto */
function limparNomeUC(texto) {
    return String(texto || '').replace(/\s+/g, ' ').replace(/\s*\*+\s*$/, '').trim();
}

/** @param {string[]} argv */
function lerArgumentos(argv) {
    /** @type {{ semanas: number, pausaMs: number, ucs: string[] }} */
    const opcoes = { semanas: 24, pausaMs: 1500, ucs: [] };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--uc') opcoes.ucs.push(argv[++i]);
        else if (a === '--semanas') opcoes.semanas = Number(argv[++i]);
        else if (a === '--pausa') opcoes.pausaMs = Number(argv[++i]);
        else throw new Error(`Argumento desconhecido: ${a} (usa --uc "Nome", --semanas N, --pausa MS)`);
    }
    if (!Number.isInteger(opcoes.semanas) || opcoes.semanas < 1 || opcoes.semanas > 52) throw new Error('--semanas tem de ser um inteiro entre 1 e 52');
    if (!Number.isFinite(opcoes.pausaMs) || opcoes.pausaMs < 500) throw new Error('--pausa tem de ser pelo menos 500 (ms)');
    if (opcoes.ucs.some(u => !u)) throw new Error('--uc precisa de um nome');
    return opcoes;
}

/** Nomes das UCs da lista: linhas folha com exatamente 1 link "Inscrições"; o nome é a 2.ª célula. @param {import('playwright').Page} page */
async function lerNomesDasUCs(page) {
    const folhas = page.locator('tr').filter({ hasNot: page.locator('tr') });
    const total = await folhas.count();
    /** @type {string[]} */
    const nomes = [];
    for (let i = 0; i < total; i++) {
        const linha = folhas.nth(i);
        if (await linha.getByRole('link', { name: 'Inscrições', exact: true }).count() !== 1) continue;
        const celulas = await linha.locator('td').allInnerTexts();
        const nome = limparNomeUC(celulas[1]);
        if (nome && !nomes.includes(nome)) nomes.push(nome);
    }
    return nomes;
}

const log = (/** @type {unknown[]} */ ...a) => console.log(...a);

async function main() {
    recusarSeAgendadorAtivo('capturar');
    const opcoes = lerArgumentos(process.argv.slice(2));
    const pasta = path.join(PASTA_BASE, carimbo());
    // S1 (auditoria da R437): as capturas trazem o nome e o número de aluno; pastas a 0700 e ficheiros a 0600, como em `nucleo` e `evidencia`.
    garantirPastaPrivada(PASTA_BASE);
    garantirPastaPrivada(pasta);
    escreverPrivado(path.join(pasta, 'LEIA-ME.txt'),
        'Esta pasta tem DADOS PESSOAIS (nome, número de aluno, horário).\n' +
        'Não a juntes a um commit, não a envies a ninguém e não a coles em conversas.\n' +
        'Para fixtures do repositório usa o anonimizador (C0.2, fatia b).\n');

    const browser = await chromium.launch({ headless: HEADLESS });
    const contexto = fs.existsSync('auth.json')
        ? await browser.newContext({ storageState: 'auth.json' })
        : await browser.newContext();
    const page = await contexto.newPage();
    /** @type {{ criadoEm: string, semanas: number, lista: { html: string, png: string, ucs: number } | null, ucs: any[] }} */
    const manifesto = { criadoEm: new Date().toISOString(), semanas: opcoes.semanas, lista: null, ucs: [] };

    try {
        await navegarComRetries(page, `${BASE_URL}/nonio/`, () => {});
        if (page.url().toLowerCase().includes('login')) {
            await loginAutomatico(page, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
            await guardarSessao(contexto);
        }
        await irParaListaDeInscricoes(page);

        await page.waitForLoadState('networkidle').catch(() => {});
        escreverPrivado(path.join(pasta, 'lista.html'), semPalavraPasse(await page.content()));
        escreverPrivado(path.join(pasta, 'lista.png'), await page.screenshot({ fullPage: true }));
        const todas = await lerNomesDasUCs(page);
        manifesto.lista = { html: 'lista.html', png: 'lista.png', ucs: todas.length };
        log(`Lista guardada: ${contar(todas.length, 'UC')}.`);

        const alvo = opcoes.ucs.length ? todas.filter(n => opcoes.ucs.includes(n)) : todas;
        for (const pedida of opcoes.ucs) {
            if (!todas.includes(pedida)) log(`  Aviso: a UC "${pedida}" não está na lista.`);
        }

        for (let i = 0; i < alvo.length; i++) {
            const nome = alvo[i];
            const base = `${String(i + 1).padStart(2, '0')}-${slug(nome)}`;
            /** @type {{ uc: string, base: string, estado?: string, ficheiros?: string[], eventosNoFeed?: number, erroFeed?: string, erro?: string }} */
            const entrada = { uc: nome, base };
            try {
                await garantirNaListaDeInscricoes(page, () => {});
                if (!(await entrarNaPaginaDaUC(page, { nome }, () => {}))) throw new Error('a linha da UC não está na lista');
                await page.waitForLoadState('networkidle').catch(() => {});
                await page.waitForTimeout(ESPERA_MS);
                entrada.estado = await classificarEstadoPagina(page);
                escreverPrivado(path.join(pasta, `${base}.html`), semPalavraPasse(await page.content()));
                escreverPrivado(path.join(pasta, `${base}.png`), await page.screenshot({ fullPage: true }));
                entrada.ficheiros = [`${base}.html`, `${base}.png`];
                try {
                    const feed = await obterFeedBruto(page, opcoes.semanas);
                    escreverPrivado(path.join(pasta, `${base}-feed.json`), JSON.stringify(feed, null, 2));
                    entrada.ficheiros.push(`${base}-feed.json`);
                    entrada.eventosNoFeed = feed.length;
                } catch (err) {
                    entrada.erroFeed = /** @type {Error} */ (err).message;
                }
                log(`  [${i + 1}/${alvo.length}] ${nome}: ${entrada.estado}, ${entrada.eventosNoFeed ?? '?'} eventos no feed`);
            } catch (err) {
                entrada.erro = /** @type {Error} */ (err).message;
                log(`  [${i + 1}/${alvo.length}] ${nome}: FALHOU (${/** @type {Error} */ (err).message})`);
            }
            manifesto.ucs.push(entrada);
            await page.waitForTimeout(opcoes.pausaMs);
        }
    } finally {
        escreverPrivado(path.join(pasta, 'MANIFESTO.json'), JSON.stringify(manifesto, null, 2));
        await browser.close();
    }

    const falhas = manifesto.ucs.filter(u => u.erro).length;
    log(`\nCaptura guardada em ${pasta} (${contar(manifesto.ucs.length - falhas, 'UC')} ok, ${falhas} com erro).`);
    log('Tem dados pessoais: não a envies nem a faças commit.');
    if (falhas) process.exitCode = 1;
}

module.exports = { slug, carimbo, limparNomeUC, lerArgumentos, lerNomesDasUCs };

if (require.main === module) {
    main().catch(err => { console.error('Erro:', err.message); process.exit(1); });
}
