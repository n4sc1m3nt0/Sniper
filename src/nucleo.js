/**
 * Funções partilhadas entre `inscrever.js` (bot real) e qualquer script de
 * teste (ex: `testarFluxoSemelhante.js`). Mantidas num só sítio para que um
 * teste que use estas funções esteja de facto a validar o código de
 * produção, e não uma cópia que possa divergir dele com o tempo.
 */
const fs = require('fs');
const path = require('path');
const { irParaListaDeInscricoes } = require('./login');
const { escreverPrivado, garantirPastaPrivada } = require('./escritaPrivada');
const { classificarErro } = require('./erros');
const { calcularBackoff } = require('./resiliencia');
const { comLimite } = require('./limite');
const { semPalavraPasse } = require('./redeSemSegredos');
const { observarEstadoHttp, registarEstadoHttp, estadoHttpDaPagina, servidorNaoAtende } = require('./estadoHttp');

const { vezDeConsultar, foiPausaPedida } = require('./ritmo');

const PASTA_SCREENSHOTS = 'screenshots';
/** R546: uma captura espera pelas letras da página; se não chegarem, eram 20 s perdidos a cada erro. */
const LIMITE_DA_CAPTURA_MS = 2000;
/** R546: ler as mensagens de erro da página não tem limite de tempo no Playwright. */
const LIMITE_DAS_MENSAGENS_MS = 4000;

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
 * Na lista real (captura de 2026-11-26) a coluna «Turmas» não tem nenhum <sup>
 * (só etiquetas como «TP1»); os <sup>*</sup> estão nos nomes das UCs do 2.º
 * semestre e não atrapalham (test/contrato-fixtures.test.js).
 * @param {string} texto
 * @returns {RegExp}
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
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {string} codigoTurma
 */
async function linhasDaTurma(page, codigoTurma) {
    const codigo = codigoTurma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regexExato = (/** @type {boolean} */ temNotasSup) => new RegExp('^\\s*' + codigo + (temNotasSup ? '' : '(?:\\d{1,2}\\))?') + '\\s*$', 'i');
    const folhas = page.locator('tr')
        .filter({ hasNot: page.locator('tr') })
        .filter({ has: page.locator('input[type="checkbox"]') });
    // R557: uma só pergunta à página, com todas as linhas e as notas; linha a linha só num duplo de teste sem `evaluateAll`.
    if (typeof folhas.evaluateAll === 'function') {
        const { notas, textos } = await folhas.evaluateAll((/** @type {Element[]} */ linhas) => ({
            notas: document.querySelector('sup') !== null,
            textos: linhas.map(linha => {
                const copia = /** @type {Element | undefined} */ (linha.querySelector('td, th')?.cloneNode(true));
                copia?.querySelectorAll('sup').forEach(nota => nota.remove());
                return (copia?.textContent || '').trim();
            })
        }));
        const exato = regexExato(notas);
        return /** @type {string[]} */ (textos).flatMap((texto, i) => (exato.test(texto) ? [folhas.nth(i)] : []));
    }
    const exato = regexExato((await page.locator('sup').count()) > 0);
    const total = await folhas.count();
    const resultado = [];
    for (let i = 0; i < total; i++) {
        const linha = folhas.nth(i);
        const primeira = (await linha.locator('td, th').first().evaluate((/** @type {Element} */ celula) => {
            const copia = /** @type {Element} */ (celula.cloneNode(true));
            copia.querySelectorAll('sup').forEach(nota => nota.remove());
            return copia.textContent || '';
        }).catch(() => '')).trim();
        if (exato.test(primeira)) resultado.push(linha);
    }
    return resultado;
}

const PASTA_DEBUG = 'debug';
/**
 * Guarda o HTML completo da página — para perceber DEPOIS o que o bot viu.
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {string} nome
 * @returns {Promise<string | null>}
 */
async function guardarHtml(page, nome) {
    try {
        garantirPastaPrivada(PASTA_DEBUG);
        const ficheiro = path.join(PASTA_DEBUG, `${Date.now()}-${nome.replace(/[^\w.-]+/g, '_')}.html`);
        escreverPrivado(ficheiro, semPalavraPasse(await page.content()));
        return ficheiro;
    } catch (_) { return null; }
}

/**
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {string} nome
 * @returns {Promise<string>}
 */
async function guardarScreenshot(page, nome) {
    garantirPastaPrivada(PASTA_SCREENSHOTS);
    const ficheiro = path.join(PASTA_SCREENSHOTS, `${Date.now()}-${nome}.png`);
    // Sem `path`: o Playwright escreveria com a máscara do sistema (644); os bytes vão pelo ajudante, a 0600 (C5.4b, AN-M2).
    try { escreverPrivado(ficheiro, await page.screenshot({ fullPage: true, timeout: LIMITE_DA_CAPTURA_MS })); } catch (_) { /* como antes: uma captura falhada nunca derruba a inscrição */ }
    return ficheiro;
}

/**
 * Navega para um URL com re-tentativas — útil no momento de abertura das
 * inscrições, quando o servidor pode estar sobrecarregado e uma falha de
 * rede momentânea não deve interromper a execução toda.
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {string} url
 * @param {(mensagem: string) => void} log
 * @param {number} [tentativas]
 * @param {{ baseMs?: number, maxMs?: number, jitterRatio?: number, random?: () => number }} [opcoesBackoff]
 * @returns {Promise<void>}
 */
async function navegarComRetries(page, url, log, tentativas = 3, opcoesBackoff = {}) {
    observarEstadoHttp(page);
    for (let i = 1; i <= tentativas; i++) {
        try {
            await vezDeConsultar(page);
            const timeoutPagina = Math.max(100, Math.min(20000, Number(page.__inforestudanteTimeoutMs) || 20000));
            const resposta = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutPagina });
            if (resposta && typeof resposta.status === 'function') {
                registarEstadoHttp(page, resposta.status());
            }
            return;
        } catch (err) {
            if (foiPausaPedida(err)) throw err; // repetir já era o que o site pediu para não fazer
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
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @returns {Promise<string>}
 */
async function classificarEstadoPagina(page) {
    observarEstadoHttp(page);
    const url = typeof page.url === 'function' ? page.url().toLowerCase() : '';
    let texto = '';
    try { texto = await page.locator('body').innerText(); } catch (_) { /* página pode estar a navegar */ }
    const textoNormalizado = texto.replace(/\s+/g, ' ').trim();
    const statusHttp = estadoHttpDaPagina(page) || 0;

    // R546: a página que o servidor deu com erro, ou a do login, não é a da UC. Fora isso, se a coluna ou as caixas de «Inscrever» lá estão, está aberta, digam os
    // avisos o que disserem: «manutenção no próximo domingo» ou uma «sala 503» faziam o bot ficar a olhar para uma página aberta até ao fim.
    if (servidorNaoAtende(statusHttp)) return 'servico_indisponivel';
    if (/login|autentica[cç][aã]o/i.test(url)) return 'sessao_expirada';

    let temColunaInscrever = false;
    try {
        temColunaInscrever = (await page.getByRole('columnheader', { name: 'Inscrever' }).count()) > 0;
    } catch (_) { /* páginas sem uma tabela de inscrições */ }
    let temCheckboxInscrever = false;
    try { temCheckboxInscrever = (await page.locator('input[name="inscrever"]').count()) > 0; } catch (_) { /* DOM incompleto */ }
    if (temColunaInscrever || temCheckboxInscrever) return 'inscricoes_abertas';

    if (/\b503\b|service(?: temporarily)? unavailable|serviço temporariamente indisponível|serviço indisponível|manutenção programada|em manutenção/i.test(textoNormalizado)) {
        return 'servico_indisponivel';
    }
    if (/múltiplos? separadores|múltiplas? abas|vários separadores|multiple tabs/i.test(textoNormalizado)) {
        return 'multiplos_separadores';
    }
    if (/sess[aã]o (?:expirada|terminada)|a sua sessão terminou/i.test(textoNormalizado)) {
        return 'sessao_expirada';
    }

    if (/inscri[cç][oõ]es.{0,50}(?:ainda n[aã]o abriram|fechadas|n[aã]o est[aã]o? abertas)|fora do per[ií]odo de inscri[cç][aã]o|per[ií]odo de inscri[cç][oõ]es.{0,30}n[aã]o/i.test(textoNormalizado)) {
        return 'inscricoes_fechadas';
    }
    return 'desconhecido';
}

/**
 * Recolhe mensagens explícitas do servidor e associa-as ao último HTTP da página.
 * @param {any} page a página do Playwright (ou um duplo de teste)
 */
async function capturarErroDaPagina(page) {
    const status = estadoHttpDaPagina(page) || null;
    /** @type {string[]} */
    let mensagens = [];
    try {
        const alertas = page.locator('[role="alert"], .alert-danger, .erro, .error, .mensagem-erro, .mensagemErro');
        if (typeof alertas.allInnerTexts === 'function') {
            mensagens = await comLimite(Promise.resolve(alertas.allInnerTexts()), LIMITE_DAS_MENSAGENS_MS, 'as mensagens da página');
        } else {
            const total = await alertas.count();
            for (let i = 0; i < total; i++) mensagens.push(await alertas.nth(i).innerText());
        }
    } catch (_) { /* página sem mensagens explícitas */ }
    mensagens = [...new Set(mensagens.map(m => String(m).replace(/\s+/g, ' ').trim()).filter(Boolean))];
    const categoria = classificarErro({ status, mensagens });
    return { status, mensagens, categoria };
}

/**
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @returns {Promise<boolean>}
 */
async function secaoDeInscricaoAberta(page) {
    return (await classificarEstadoPagina(page)) === 'inscricoes_abertas';
}

/**
 * R554: nas páginas reais, depois do conteúdo e do formulário vem o `#avisoJavaScript`, e só depois quatro guiões (os do calendário e das tabelas) de que o
 * sniper não precisa. Com a marca na página, tudo o que se lê e carrega já lá está. Sem ela (outra página, o simulador), espera-se pelo fim, como antes.
 * @param {any} page a página do Playwright (ou um duplo de teste)
 */
async function paginaPronta(page) {
    const inteira = Promise.resolve(page.waitForLoadState('domcontentloaded'));
    if (typeof page.waitForSelector !== 'function') return inteira;
    const marca = page.waitForSelector('#avisoJavaScript', { state: 'attached' });
    await Promise.any([inteira, marca]).catch(() => inteira);
}

/** O nome sem a nota de rodapé («Análise Matemática II *», «Física1)»), sem espaços a mais e em minúsculas. @param {string} t */
const nomeSimples = t => t.normalize('NFC').replace(/\s+/g, ' ').trim().replace(/(?:\s*(?:\*+|\d{1,2}\)))+$/, '').toLowerCase();

/** O que vem a seguir ao nome é um número («II», «2»)? Então é outra cadeira. */
const SEGUE_UM_NUMERO = /^\s*(?:[ivx]+|\d+)(?![a-zà-ÿ0-9])/i;

/**
 * R564: que linha da lista é a desta cadeira. O código manda, quando se sabe; depois o nome igual; e só por fim um nome abreviado, se servir a uma única.
 * «Estatística» nunca é «Estatística II». Com mais do que uma possível devolve -1: abrir a cadeira errada é pior do que não abrir nenhuma.
 * @param {string[][]} linhas as células de cada linha @param {{ nome: string, codigo?: string }} uc @param {(quantas: number) => void} [aoDuvidar]
 * @returns {number}
 */
function escolherLinhaDaUC(linhas, uc, aoDuvidar = () => {}) {
    const uma = (/** @type {(celulas: string[]) => boolean} */ serve) => linhas.flatMap((l, i) => (serve(l) ? [i] : []));
    const nome = nomeSimples(uc.nome);
    const regex = regexTextoIsolado(uc.nome.trim());
    const criterios = [
        (/** @type {string[]} */ l) => Boolean(uc.codigo) && l.some(c => c.trim() === uc.codigo),
        (/** @type {string[]} */ l) => l.some(c => nomeSimples(c) === nome),
        (/** @type {string[]} */ l) => l.some(c => { const t = c.normalize('NFC').replace(/\s+/g, ' '), m = regex.exec(t); return m !== null && !SEGUE_UM_NUMERO.test(t.slice(m.index + m[0].length)); })
    ];
    for (const serve of criterios) {
        const achadas = uma(serve);
        if (achadas.length === 1) return achadas[0];
        if (achadas.length > 1) { aoDuvidar(achadas.length); return -1; }
    }
    const parecidas = uma(l => l.some(c => regex.test(c)));
    if (parecidas.length) aoDuvidar(parecidas.length);
    return -1;
}

/**
 * A linha da lista desta cadeira, com as células, ou `null`. Só linhas sem outra lá dentro e com uma só ligação «Inscrições»: as tabelas-contentor não contam.
 * @param {any} page @param {{ nome: string, codigo?: string }} uc @param {(mensagem: string) => void} [log]
 * @returns {Promise<{ linha: any, celulas: string[] } | null>}
 */
async function linhaDaUC(page, uc, log = () => {}) {
    const folhas = page.locator('tr').filter({ hasNot: page.locator('tr') });
    /** @type {{ i: number, celulas: string[] }[]} */
    let linhas = [];
    if (typeof folhas.evaluateAll === 'function') { // R557: tudo com uma só pergunta à página
        linhas = await folhas.evaluateAll((/** @type {HTMLElement[]} */ trs) => trs
            .map((l, i) => ({ i, ligacoes: [...l.querySelectorAll('a[href]')].filter(a => (/** @type {HTMLElement} */ (a).innerText || '').replace(/\s+/g, ' ').trim() === 'Inscrições').length, celulas: [...l.querySelectorAll('td')].map(c => c.innerText || '') }))
            .filter(l => l.ligacoes === 1).map(({ i, celulas }) => ({ i, celulas })));
    } else {
        for (let i = 0, total = await folhas.count(); i < total; i++) {
            const linha = folhas.nth(i);
            if (await linha.getByRole('link', { name: 'Inscrições', exact: true }).count() === 1) linhas.push({ i, celulas: await linha.locator('td').allInnerTexts() });
        }
    }
    const qual = escolherLinhaDaUC(linhas.map(l => l.celulas), uc, quantas => log(`  ATENÇÃO: «${uc.nome}» não identifica uma única cadeira da lista (nomes parecidos: ${quantas}): nenhuma foi aberta. Confirma o nome completo no config.json, ou corre o iA.`));
    return qual < 0 ? null : { linha: folhas.nth(linhas[qual].i), celulas: linhas[qual].celulas.map(t => t.replace(/\s+/g, ' ').trim()) };
}

/**
 * @param {import('playwright').Page} page
 * @param {{ nome: string, codigo?: string }} uc
 * @param {(mensagem: string) => void} [log]
 */
async function entrarNaPaginaDaUC(page, uc, log = (_mensagem) => {}) {
    observarEstadoHttp(page);
    const achada = await linhaDaUC(page, uc, log);
    if (!achada) return false;
    await vezDeConsultar(page);
    await achada.linha.getByRole('link', { name: 'Inscrições', exact: true }).click();
    await paginaPronta(page);
    return true;
}

/**
 * Lê, na LISTA de inscrições, o texto da coluna "Turmas" da linha da UC
 * (ex.: "TP2", ou "PL9 e TP1"). É a forma de confirmar uma gravação: no feed
 * real do calendário, a turma da PRÓPRIA UC em que estás inscrito NÃO vem
 * marcada com classeHorario2 (só as das outras UCs) — ver
 * docs/NOTAS-DE-DESENVOLVIMENTO.md. Devolve null se não conseguir ler.
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {{ nome: string }} uc
 * @returns {Promise<string | null>}
 */
async function turmasNaLista(page, uc) {
    const achada = await linhaDaUC(page, uc);
    if (!achada) return null;
    const { linha, celulas } = achada;
    const tabela = linha.locator('xpath=ancestor::table[1]');
    const cabecalhos = (/** @type {string[]} */ (await tabela.locator('th').allInnerTexts())).map(t => t.replace(/\s+/g, ' ').trim());
    const indice = cabecalhos.findIndex(t => /^turmas$/i.test(t));
    if (indice >= 0 && cabecalhos.length === celulas.length) return celulas[indice];

    // Cabeçalhos e células não alinham: usa o texto da linha SEM o nome da UC
    // (para o nome nunca poder "confirmar" uma turma por engano).
    const nomeNormalizado = nomeSimples(uc.nome);
    return celulas.filter(c => !nomeSimples(c).includes(nomeNormalizado)).join(' ');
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
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {(mensagem: string) => void} log
 * @returns {Promise<void>}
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
        await vezDeConsultar(page);
        await botaoVoltar.first().click();
        await paginaPronta(page);
        exigirSessao(page);
        if (await page.getByRole('link', { name: 'Inscrições', exact: true }).count() > 0) {
            return;
        }
    }

    await irDeNovoParaALista(page, log);
}

/** R546: a sessão acabou e estamos na página de login: diz-se já, em vez de esperar 20 s por uma ligação que lá não está. @param {any} page */
function exigirSessao(page) {
    const url = typeof page.url === 'function' ? String(page.url()) : '';
    if (/\/login(?:\.do)?(?:[/?#]|$)/i.test(url)) throw new Error('sessão expirada: o site mandou para a página de login');
}

/**
 * Chega à lista a partir da página inicial, mesmo que já lá estejamos: a lista que se lê a seguir acabou de sair do servidor.
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {(mensagem: string) => void} log
 */
async function irDeNovoParaALista(page, log) {
    log('  A reconstruir o caminho até à lista de inscrições (via navegação nova, não histórico)...');
    const BASE_URL = process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
    await navegarComRetries(page, `${BASE_URL}/nonio/`, log);
    exigirSessao(page);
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
    paginaPronta,
    entrarNaPaginaDaUC,
    garantirNaListaDeInscricoes,
    irDeNovoParaALista,
    turmasNaLista,
    escolherLinhaDaUC,
    regexTextoIsolado
};
