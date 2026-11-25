/**
 * Funções partilhadas entre `inscrever.js` (bot real) e qualquer script de
 * teste (ex: `testarFluxoSemelhante.js`). Mantidas num só sítio para que um
 * teste que use estas funções esteja de facto a validar o código de
 * produção, e não uma cópia que possa divergir dele com o tempo.
 */
const fs = require('fs');
const path = require('path');
const { irParaListaDeInscricoes } = require('./login');
const { classificarErro } = require('./erros');
const { calcularBackoff } = require('./resiliencia');

const ESTADO_HTTP_POR_PAGINA = new WeakMap();
const PAGINAS_COM_OBSERVADOR_HTTP = new WeakSet();

function observarEstadoHttp(page) {
    if (!page || typeof page.on !== 'function' || PAGINAS_COM_OBSERVADOR_HTTP.has(page)) return;
    PAGINAS_COM_OBSERVADOR_HTTP.add(page);
    page.on('response', response => {
        try {
            const pedido = response.request();
            if (pedido.isNavigationRequest && !pedido.isNavigationRequest()) return;
            ESTADO_HTTP_POR_PAGINA.set(page, response.status());
        } catch (_) { /* alguns doubles de teste não expõem request() */ }
    });
}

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
 *
 * Notas de rodapé: na página real vêm em <sup> colada ao código (HTML
 * `TP10<sup><b>1)</b></sup>`), e o texto da célula fica «TP101)». Lido como
 * texto simples, o «TP1» + «01)» do TP10 passava por «TP1» e o bot via duas
 * linhas para o TP1. Por isso a célula lê-se SEM os <sup> e tem de ser
 * exatamente o código. O formato antigo «PL11)» (nota em texto, sem <sup>)
 * só vale se a página não tiver nenhuma nota em <sup>.
 */
async function linhasDaTurma(page, codigoTurma) {
    const codigo = codigoTurma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const temNotasSup = (await page.locator('sup').count()) > 0;
    const regexExato = new RegExp(
        '^\\s*' + codigo + (temNotasSup ? '' : '(?:\\d{1,2}\\))?') + '\\s*$', 'i'
    );
    const folhas = page.locator('tr')
        .filter({ hasNot: page.locator('tr') })
        .filter({ has: page.locator('input[type="checkbox"]') });
    const total = await folhas.count();
    const resultado = [];
    for (let i = 0; i < total; i++) {
        const linha = folhas.nth(i);
        const primeira = (await linha.locator('td, th').first().evaluate(celula => {
            const copia = /** @type {Element} */ (celula.cloneNode(true));
            copia.querySelectorAll('sup').forEach(nota => nota.remove());
            return copia.textContent || '';
        }).catch(() => '')).trim();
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
async function navegarComRetries(page, url, log, tentativas = 3, opcoesBackoff = {}) {
    observarEstadoHttp(page);
    for (let i = 1; i <= tentativas; i++) {
        try {
            const timeoutPagina = Math.max(100, Math.min(20000, Number(page.__inforestudanteTimeoutMs) || 20000));
            const resposta = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutPagina });
            if (resposta && typeof resposta.status === 'function') {
                ESTADO_HTTP_POR_PAGINA.set(page, resposta.status());
            }
            return;
        } catch (err) {
            log(`  Falha ao navegar (tentativa ${i}/${tentativas}): ${/** @type {Error} */ (err).message}`);
            if (i === tentativas) throw err;
            const esperaMs = calcularBackoff(i, opcoesBackoff);
            log(`  Nova tentativa em ${esperaMs} ms (backoff exponencial com jitter).`);
            await new Promise(r => setTimeout(r, esperaMs));
        }
    }
}

/**
 * Verificação simples e rápida — SEM espera nem reloads internos. Isto é o
 * que torna o round-robin possível: cada volta gasta o mínimo de tempo
 * possível a checar cada UC, para não ficarmos "presos" numa só.
 */
/**
 * Classifica o estado visível da aplicação. `desconhecido` é deliberado:
 * ausência da coluna Inscrever, por si só, não prova que as inscrições estão
 * fechadas e não deve esconder manutenção, sessão expirada ou bloqueios.
 */
async function classificarEstadoPagina(page) {
    observarEstadoHttp(page);
    const url = typeof page.url === 'function' ? page.url().toLowerCase() : '';
    let texto = '';
    try { texto = await page.locator('body').innerText(); } catch (_) { /* página pode estar a navegar */ }
    const textoNormalizado = texto.replace(/\s+/g, ' ').trim();
    const statusHttp = ESTADO_HTTP_POR_PAGINA.get(page);

    if ((statusHttp >= 500 && statusHttp <= 599) || /\b503\b|service(?: temporarily)? unavailable|serviço temporariamente indisponível|serviço indisponível|manutenção programada|em manutenção/i.test(textoNormalizado)) {
        return 'servico_indisponivel';
    }
    if (/múltiplos? separadores|múltiplas? abas|vários separadores|multiple tabs/i.test(textoNormalizado)) {
        return 'multiplos_separadores';
    }
    if (/login|autentica[cç][aã]o/i.test(url) || /sess[aã]o (?:expirada|terminada)|a sua sessão terminou/i.test(textoNormalizado)) {
        return 'sessao_expirada';
    }

    let temColunaInscrever = false;
    try {
        temColunaInscrever = (await page.getByRole('columnheader', { name: 'Inscrever' }).count()) > 0;
    } catch (_) { /* páginas sem uma tabela de inscrições */ }
    let temCheckboxInscrever = false;
    try { temCheckboxInscrever = (await page.locator('input[name="inscrever"]').count()) > 0; } catch (_) { /* DOM incompleto */ }
    if (temColunaInscrever || temCheckboxInscrever) return 'inscricoes_abertas';

    if (/inscri[cç][oõ]es.{0,50}(?:ainda n[aã]o abriram|fechadas|n[aã]o est[aã]o? abertas)|fora do per[ií]odo de inscri[cç][aã]o|per[ií]odo de inscri[cç][oõ]es.{0,30}n[aã]o/i.test(textoNormalizado)) {
        return 'inscricoes_fechadas';
    }
    return 'desconhecido';
}

/** Recolhe mensagens explícitas do servidor e associa-as ao último HTTP da página. */
async function capturarErroDaPagina(page) {
    const status = ESTADO_HTTP_POR_PAGINA.get(page) || null;
    /** @type {string[]} */
    let mensagens = [];
    try {
        const alertas = page.locator('[role="alert"], .alert-danger, .erro, .error, .mensagem-erro, .mensagemErro');
        if (typeof alertas.allInnerTexts === 'function') {
            mensagens = await alertas.allInnerTexts();
        } else {
            const total = await alertas.count();
            for (let i = 0; i < total; i++) mensagens.push(await alertas.nth(i).innerText());
        }
    } catch (_) { /* página sem mensagens explícitas */ }
    mensagens = [...new Set(mensagens.map(m => String(m).replace(/\s+/g, ' ').trim()).filter(Boolean))];
    const categoria = classificarErro({ status, mensagens });
    return { status, mensagens, categoria };
}

async function secaoDeInscricaoAberta(page) {
    return (await classificarEstadoPagina(page)) === 'inscricoes_abertas';
}

/**
 * @param {import('playwright').Page} page
 * @param {{ nome: string }} uc
 * @param {(mensagem: string) => void} [log]
 */
async function entrarNaPaginaDaUC(page, uc, log = (_mensagem) => {}) {
    observarEstadoHttp(page);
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
 * Lê, na LISTA de inscrições, o texto da coluna "Turmas" da linha da UC
 * (ex.: "TP2", ou "PL9 e TP1"). É a forma de confirmar uma gravação: no feed
 * real do calendário, a turma da PRÓPRIA UC em que estás inscrito NÃO vem
 * marcada com classeHorario2 (só as das outras UCs) — ver
 * docs/NOTAS-DE-DESENVOLVIMENTO.md. Devolve null se não conseguir ler.
 */
async function turmasNaLista(page, uc) {
    const regexNome = regexTextoIsolado(uc.nome);
    const folhas = page.locator('tr').filter({ hasNot: page.locator('tr') });
    const total = await folhas.count();
    for (let i = 0; i < total; i++) {
        const linha = folhas.nth(i);
        if (!regexNome.test(await linha.innerText().catch(() => ''))) continue;
        if (await linha.getByRole('link', { name: 'Inscrições', exact: true }).count() !== 1) continue;

        const celulas = (await linha.locator('td').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
        const tabela = linha.locator('xpath=ancestor::table[1]');
        const cabecalhos = (await tabela.locator('th').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
        const indice = cabecalhos.findIndex(t => /^turmas$/i.test(t));
        if (indice >= 0 && cabecalhos.length === celulas.length) return celulas[indice];

        // Cabeçalhos e células não alinham: usa o texto da linha SEM o nome da UC
        // (para o nome nunca poder "confirmar" uma turma por engano).
        const nomeNormalizado = uc.nome.replace(/\s+/g, ' ').trim();
        return celulas.filter(c => !c.includes(nomeNormalizado)).join(' ');
    }
    return null;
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
    observarEstadoHttp(page);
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
    classificarEstadoPagina,
    capturarErroDaPagina,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    turmasNaLista,
    regexTextoIsolado
};
