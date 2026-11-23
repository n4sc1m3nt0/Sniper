/**
 * Funções partilhadas entre `inscrever.js` (bot real) e qualquer script de
 * teste (ex: `testarFluxoSemelhante.js`). Mantidas num só sítio para que um
 * teste que use estas funções esteja de facto a validar o código de
 * produção, e não uma cópia que possa divergir dele com o tempo.
 */
const fs = require('fs');
const path = require('path');
const { irParaListaDeInscricoes } = require('./login');

const PASTA_SCREENSHOTS = 'screenshots';

/**
 * Regex que só corresponde a `texto` como um TOKEN ISOLADO — nunca como
 * parte de um código/nome maior. Isto evita a mesma armadilha em toda a
 * parte: usar `hasText`/`.includes()` com substring simples faria "TP1"
 * corresponder também a "TP10".."TP19", "PL9" a "PL90"/"PL91", ou até o
 * nome de uma UC corresponder ao nome de outra que o tenha como prefixo
 * (ex: "Análise Matemática I" é uma substring literal de "Análise
 * Matemática II"). Usada tanto para códigos de turma como para nomes de UC.
 *
 * Também tolera uma nota de rodapé colada diretamente a seguir ao código,
 * sem espaço a separar (ex: célula "PL11)" a significar "turma PL1" +
 * nota de rodapé "1)" — sem isto, "PL1" ficaria indistinguível de "PL11").
 * Isto assume o padrão comum "1-2 dígitos seguidos de ')'" para notas de
 * rodapé; se a aplicação usar outro formato, esta parte não ajuda (nem
 * atrapalha) e convém confirmar com o HTML real da célula.
 */
function regexTextoIsolado(texto) {
    const escapado = texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![A-Za-zÀ-ÿ0-9])${escapado}(?:\\d{1,2}\\))?(?![A-Za-zÀ-ÿ0-9])`, 'i');
}


/**
 * Devolve as linhas REAIS de uma turma: só <tr> "folha" (sem nenhum <tr>
 * lá dentro) cuja PRIMEIRA célula é exatamente o código da turma.
 *
 * Porquê: a página real do InforEstudante põe a tabela de turmas dentro de
 * várias tabelas de layout. Um simples `tr` com `hasText` apanhava a linha
 * real + todas as <tr> que a envolvem (na execução de 10/09 eram 4 por
 * turma) e o bot abortava por "ambiguidade". Filtrar só as <tr> sem <tr>
 * lá dentro elimina os contentores, não importa quantos níveis haja.
 */
async function linhasDaTurma(page, codigoTurma) {
    const regexExato = new RegExp(
        '^\\s*' + codigoTurma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\d{1,2}\\))?\\s*$', 'i'
    );
    const folhas = page.locator('tr')
        .filter({ hasNot: page.locator('tr') })
        .filter({ has: page.locator('input[type="checkbox"]') });
    const total = await folhas.count();
    const resultado = [];
    for (let i = 0; i < total; i++) {
        const linha = folhas.nth(i);
        const primeira = (await linha.locator('td, th').first().innerText().catch(() => '')).trim();
        if (regexExato.test(primeira)) resultado.push(linha);
    }
    return resultado;
}

const PASTA_DEBUG = 'debug';
/** Guarda o HTML completo da página — para perceber DEPOIS o que o bot viu. */
async function guardarHtml(page, nome) {
    try {
        if (!fs.existsSync(PASTA_DEBUG)) fs.mkdirSync(PASTA_DEBUG);
        const ficheiro = path.join(PASTA_DEBUG, `${Date.now()}-${nome.replace(/[^\w.-]+/g, '_')}.html`);
        fs.writeFileSync(ficheiro, await page.content());
        return ficheiro;
    } catch (_) { return null; }
}

async function guardarScreenshot(page, nome) {
    if (!fs.existsSync(PASTA_SCREENSHOTS)) fs.mkdirSync(PASTA_SCREENSHOTS);
    const ficheiro = path.join(PASTA_SCREENSHOTS, `${Date.now()}-${nome}.png`);
    await page.screenshot({ path: ficheiro, fullPage: true }).catch(() => {});
    return ficheiro;
}

/**
 * Navega para um URL com re-tentativas — útil no momento de abertura das
 * inscrições, quando o servidor pode estar sobrecarregado e uma falha de
 * rede momentânea não deve interromper a execução toda.
 */
async function navegarComRetries(page, url, log, tentativas = 3) {
    for (let i = 1; i <= tentativas; i++) {
        try {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
            return;
        } catch (err) {
            log(`  Falha ao navegar (tentativa ${i}/${tentativas}): ${err.message}`);
            if (i === tentativas) throw err;
            await new Promise(r => setTimeout(r, 1500));
        }
    }
}

/**
 * Verificação simples e rápida — SEM espera nem reloads internos. Isto é o
 * que torna o round-robin possível: cada volta gasta o mínimo de tempo
 * possível a checar cada UC, para não ficarmos "presos" numa só.
 */
async function secaoDeInscricaoAberta(page) {
    return (await page.getByRole('columnheader', { name: 'Inscrever' }).count()) > 0;
}

async function entrarNaPaginaDaUC(page, uc, log = () => {}) {
    // Páginas com tabelas aninhadas podem fazer com que várias "tr" correspondam
    // ao mesmo filtro de texto (incluindo tabelas-contentor). Por isso escolhemos
    // especificamente a linha que tem exatamente 1 link "Inscrições" — essa é a
    // linha real da UC, não um contentor com todas as UCs lá dentro.
    const candidatas = page.locator('tr', { hasText: regexTextoIsolado(uc.nome) });
    const total = await candidatas.count();
    const linhasValidas = [];
    for (let i = 0; i < total; i++) {
        const linha = candidatas.nth(i);
        if (await linha.getByRole('link', { name: 'Inscrições', exact: true }).count() === 1) {
            linhasValidas.push(linha);
        }
    }

    if (linhasValidas.length === 0) return false;

    if (linhasValidas.length > 1) {
        // Não abortamos aqui (ao contrário de `selecionarTurma` para códigos
        // de turma) porque duas UCs com nomes verdadeiramente ambíguos são
        // muito mais raras — mas fica registado para se poder confirmar.
        log(`  ATENÇÃO: encontrei ${linhasValidas.length} linhas diferentes que parecem corresponder ao nome "${uc.nome}" — a usar a primeira. Confirma que não há duas UCs com nomes parecidos na lista.`);
    }

    await linhasValidas[0].getByRole('link', { name: 'Inscrições', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');
    return true;
}

/**
 * Garante que a página está na lista de inscrições (onde cada UC tem um
 * link "Inscrições"), SEM NUNCA usar os botões de recuar/avançar do browser
 * — a aplicação bloqueia explicitamente múltiplos separadores/navegação por
 * histórico ("Ainda não é possível navegar... utilizando múltiplos
 * separadores... evitando os botões de retroceder e avançar do browser").
 *
 * Usa antes o botão/link "Voltar" da PRÓPRIA aplicação (o mesmo que fica ao
 * lado do botão "Gravar"); se não existir ou não resultar, reconstrói o
 * caminho todo a partir da página inicial (navegação nova para a frente,
 * nunca histórico do browser).
 */
async function garantirNaListaDeInscricoes(page, log) {
    if (await page.getByRole('link', { name: 'Inscrições', exact: true }).count() > 0) {
        return; // já lá estamos
    }

    const botaoVoltar = page
        .getByRole('button', { name: 'Voltar' })
        .or(page.getByRole('link', { name: 'Voltar' }))
        .or(page.locator('input[type="submit"][value="Voltar"]'));

    if (await botaoVoltar.count() > 0) {
        await botaoVoltar.first().click();
        await page.waitForLoadState('domcontentloaded');
        if (await page.getByRole('link', { name: 'Inscrições', exact: true }).count() > 0) {
            return;
        }
    }

    log('  A reconstruir o caminho até à lista de inscrições (via navegação nova, não histórico)...');
    const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    await navegarComRetries(page, `${BASE_URL}/nonio/`, log);
    await irParaListaDeInscricoes(page);
    await page.waitForLoadState('domcontentloaded');
}

module.exports = {
    guardarScreenshot,
    guardarHtml,
    linhasDaTurma,
    navegarComRetries,
    secaoDeInscricaoAberta,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    regexTextoIsolado
};
