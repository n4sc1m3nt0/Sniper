const { contar } = require('./plural');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { lerConfig } = require('./config');
const { normalizar } = require('./horarios');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { navegarComRetries, entrarNaPaginaDaUC, classificarEstadoPagina } = require('./nucleo');

const PASTA_FIXTURAS = path.join(__dirname, '..', 'test', 'fixtures', 'real');
const slug = (/** @type {string} */ texto) => normalizar(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** @param {string} nome */
function referenciaFixture(nome) {
    const ficheiro = fs.readdirSync(PASTA_FIXTURAS).find(f => /^\d{2}-.+\.html$/.test(f) && f.slice(3, -5) === slug(nome));
    if (!ficheiro) return null;
    const numero = Number(ficheiro.slice(0, 2));
    return { ficheiro, estado: numero <= 5 ? 'inscricoes_abertas' : 'desconhecido' };
}

/** @param {any} page a página do Playwright (ou um duplo de teste) */
async function assinaturaEstrutural(page) {
    return page.evaluate(() => Array.from(document.querySelectorAll('table.displaytable'), tabela => {
        const normalizarTexto = (/** @type {string | null | undefined} */ valor) => (valor || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
        const linhas = Array.from(tabela.querySelectorAll(':scope > tbody > tr'));
        const cabecalho = Array.from(tabela.querySelectorAll(':scope > thead th'), th => normalizarTexto(/** @type {HTMLElement} */ (th).innerText));
        const celulas = linhas.map(linha => linha.querySelectorAll(':scope > td').length);
        return {
            cabecalho,
            linhas: linhas.length,
            celulas: Math.max(0, ...celulas),
            controlosInscricao: tabela.querySelectorAll('input[name="inscrever"]').length,
            avisosVaga: tabela.querySelectorAll('.remember').length
        };
    }));
}

async function main() {
    const config = lerConfig();
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    try {
        const contexto = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const pagina = await contexto.newPage();
        const paginaReferencia = await contexto.newPage();
        await paginaReferencia.route('**/*', rota => rota.abort());
        const base = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
        await navegarComRetries(pagina, `${base}/nonio/`, () => {});
        if (pagina.url().toLowerCase().includes('login')) {
            await loginAutomatico(pagina, process.env.INFORESTUDANTE_USER, process.env.INFORESTUDANTE_PASS);
        }
        await irParaListaDeInscricoes(pagina);
        let falhas = 0;
        for (const uc of config.unidadesCurriculares) {
            const referencia = referenciaFixture(uc.nome);
            if (!referencia) {
                console.log(`[FALHA] ${uc.nome}: sem fixture de referência.`);
                falhas++;
                continue;
            }
            await paginaReferencia.setContent(fs.readFileSync(path.join(PASTA_FIXTURAS, referencia.ficheiro), 'utf8'));
            const estruturaEsperada = await assinaturaEstrutural(paginaReferencia);
            const encontrada = await entrarNaPaginaDaUC(pagina, uc, () => {});
            const estado = encontrada ? await classificarEstadoPagina(pagina) : 'UC_nao_encontrada';
            const estruturaAtual = encontrada ? await assinaturaEstrutural(pagina) : null;
            const estadoOk = estado === referencia.estado;
            const estruturaOk = JSON.stringify(estruturaAtual) === JSON.stringify(estruturaEsperada);
            const ok = estadoOk && estruturaOk;
            console.log(`[${ok ? 'OK' : 'DERIVA'}] ${uc.nome}: estado ${referencia.estado} → ${estado}; estrutura ${estruturaOk ? 'igual' : 'diferente'} (${referencia.ficheiro})`);
            if (!ok) falhas++;
            await navegarComRetries(pagina, `${base}/nonio/`, () => {});
            await irParaListaDeInscricoes(pagina);
        }
        console.log(`Deriva estrutural: ${falhas ? `${contar(falhas, 'divergência')}` : 'sem divergências'}.`);
        return falhas ? 1 : 0;
    } finally { await browser.close(); }
}

if (require.main === module) {
    require('dotenv').config();
    // C5.1a-3 (N2): regra 5 antes de abrir o browser com a conta.
    try { require('./lock').recusarSeAgendadorAtivo('deriva'); } catch (err) { console.error('Erro:', /** @type {Error} */ (err).message); process.exit(1); }
    main().then(codigo => { process.exitCode = codigo; }).catch(err => { console.error(`Erro na deriva: ${err.message}`); process.exitCode = 1; });
}

module.exports = { referenciaFixture, assinaturaEstrutural, main };
