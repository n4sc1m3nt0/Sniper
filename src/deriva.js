const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { lerConfig } = require('./config');
const { normalizar } = require('./horarios');
const { loginAutomatico, irParaListaDeInscricoes } = require('./login');
const { navegarComRetries, entrarNaPaginaDaUC, classificarEstadoPagina } = require('./nucleo');

const PASTA_FIXTURAS = path.join(__dirname, '..', 'test', 'fixtures', 'real');
const slug = texto => normalizar(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function referenciaFixture(nome) {
    const ficheiro = fs.readdirSync(PASTA_FIXTURAS).find(f => /^\d{2}-.+\.html$/.test(f) && f.slice(3, -5) === slug(nome));
    if (!ficheiro) return null;
    const numero = Number(ficheiro.slice(0, 2));
    return { ficheiro, estado: numero <= 5 ? 'inscricoes_abertas' : 'desconhecido' };
}

async function main() {
    const config = lerConfig('./config.json');
    const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
    try {
        const contexto = fs.existsSync('auth.json') ? await browser.newContext({ storageState: 'auth.json' }) : await browser.newContext();
        const pagina = await contexto.newPage();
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
            const encontrada = await entrarNaPaginaDaUC(pagina, uc, () => {});
            const estado = encontrada ? await classificarEstadoPagina(pagina) : 'UC_nao_encontrada';
            const ok = estado === referencia.estado;
            console.log(`[${ok ? 'OK' : 'DERIVA'}] ${uc.nome}: ${referencia.estado} → ${estado} (${referencia.ficheiro})`);
            if (!ok) falhas++;
            await navegarComRetries(pagina, `${base}/nonio/`, () => {});
            await irParaListaDeInscricoes(pagina);
        }
        console.log(`Deriva estrutural: ${falhas ? `${falhas} divergência(s)` : 'sem divergências'}.`);
        return falhas ? 1 : 0;
    } finally { await browser.close(); }
}

if (require.main === module) {
    require('dotenv').config();
    main().then(codigo => { process.exitCode = codigo; }).catch(err => { console.error(`Erro na deriva: ${err.message}`); process.exitCode = 1; });
}

module.exports = { referenciaFixture, main };
