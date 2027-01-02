/**
 * Módulo de login no InforEstudante.
 * Seletores confirmados via `npx playwright codegen` em 2026-09-08.
 */
// Parametrizável só para testes locais contra o mock (ver mock/servidor.js);
// em produção fica sempre o domínio real, porque a variável nunca é definida.
// R547: lê-se a cada login, e não ao carregar o módulo: um teste que carregava isto antes de apontar para o mock ia bater ao site verdadeiro.
const enderecoDoSite = () => process.env.MOCK_BASE_URL || 'https://inforestudante.uc.pt';
const { observarEstadoHttp, exigirServidorDisponivel } = require('./estadoHttp');
const { vezDeConsultar } = require('./ritmo');

/**
 * R543 (D468): o site da universidade, por https, ou um simulador nesta máquina. Um MOCK_BASE_URL perdido no ambiente ou no `.env` nunca
 * pode levar a palavra-passe a outro sítio.
 * @param {string} url
 */
function destinoDeConfianca(url) {
    let u;
    try { u = new URL(url); } catch { return false; }
    if (u.protocol === 'https:' && u.host === 'inforestudante.uc.pt') return true;
    return /^https?:$/.test(u.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
}

/** R545: o código com que o `preflight` e o `inscrever` saem quando o site recusou o login. Quem os lança não insiste: repetir uma palavra-passe errada pode bloquear a conta. */
const CODIGO_LOGIN_RECUSADO = 3;
const LOGIN_RECUSADO = 'LOGIN_RECUSADO';
/** @param {unknown} erro */
const loginFoiRecusado = erro => /** @type {any} */ (erro)?.code === LOGIN_RECUSADO;

/** O que o site escreve na página quando recusa o login. */
const CAIXA_DO_ERRO = '#div_erros_preenchimento_formulario';

/** @param {string | null} motivo o que o site escreveu, quando se sabe @param {boolean} captcha se ele o está a pedir */
function loginRecusado(motivo, captcha) {
    const disse = motivo ? `: «${motivo.replace(/[.\s]+$/, '')}»` : '';
    const fazer = captcha
        ? 'O site está a pedir um captcha: entra à mão no InforEstudante, resolve-o, e confirma o utilizador e a palavra-passe nas Configurações (credenciais).'
        : 'Confirma o utilizador e a palavra-passe nas Configurações (credenciais). Se, ao entrares à mão no InforEstudante, o site te pedir um captcha, resolve-o e tenta outra vez.';
    return Object.assign(new Error(`O site não aceitou o login${disse}. ${fazer}`), { code: LOGIN_RECUSADO });
}

/** @param {any} page @returns {Promise<Error | null>} */
async function recusaNaPagina(page) {
    const caixa = page.locator(CAIXA_DO_ERRO);
    if (await caixa.count() === 0) return null;
    const motivo = String(await caixa.first().innerText({ timeout: 1000 })).replace(/\s+/g, ' ').trim().slice(0, 200);
    const captcha = await page.locator('input[name="tipoCaptcha"]:not([value=""])').count() > 0;
    return loginRecusado(motivo || null, captcha);
}

/**
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {string | undefined} utilizador vem do ambiente e pode faltar
 * @param {string | undefined} password vem do ambiente e pode faltar
 */
async function loginAutomatico(page, utilizador, password) {
    const base = enderecoDoSite();
    if (!destinoDeConfianca(base)) throw new Error('O endereço do login não é o site da universidade: a palavra-passe não foi escrita. Tira o MOCK_BASE_URL do ambiente e do .env.');
    observarEstadoHttp(page);
    // R547: a segunda rede. O `node --test` marca os processos dele (e os que eles lançam); num teste nunca se escreve uma palavra-passe no site verdadeiro.
    // Só trava um browser a sério: os dublês dos testes não têm `context()`.
    if (process.env.NODE_TEST_CONTEXT && new URL(base).protocol === 'https:' && typeof page.context === 'function') throw new Error('Isto é um teste: o login só pode ir para o simulador, nunca para o site verdadeiro.');
    await vezDeConsultar(page);
    await page.goto(`${base}/nonio/security/login.do`, {
        waitUntil: 'domcontentloaded'
    });
    exigirServidorDisponivel(page, 'na página de login'); // R545: um 503 aqui não é uma palavra-passe errada, e não vale a pena esperar pelos campos

    await page.getByRole('textbox', { name: 'Utilizador' }).fill(utilizador);
    await page.getByRole('textbox', { name: 'Palavra-chave' }).fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();

    // Confirma que saímos da página de login
    /** @type {NodeJS.Timeout | undefined} */ let olhar;
    // R546: um 5xx na resposta ao «Entrar» deixa-nos na mesma página; sem olhar para ele, esperavam-se os 30 s inteiros, com as inscrições já abertas.
    const caiu = new Promise((_resolve, rejeitar) => {
        olhar = setInterval(() => {
            try { exigirServidorDisponivel(page, 'ao entrar na conta'); } catch (erro) { rejeitar(erro); }
            // A recusa chega em menos de um segundo, escrita na página: não se esperam os 30 s.
            if (typeof page.locator === 'function') recusaNaPagina(page).then(erro => { if (erro) rejeitar(erro); }, () => { /* a página está a mudar */ });
        }, 200);
    });
    try {
        await Promise.race([page.waitForURL((/** @type {URL} */ url) => !url.pathname.toLowerCase().includes('login'), { timeout: 30000 }), caiu]);
    } catch (err) {
        // R523: ao fim de 30 s ainda na página de login, o site recusou o login (credenciais erradas ou um captcha); o timeout
        // técnico não dizia isto a ninguém. Outros erros (a rede, o browser) passam tal e qual.
        let aindaNoLogin = false;
        try { aindaNoLogin = new URL(page.url()).pathname.toLowerCase().includes('login'); } catch { /* sem URL, fica o erro original */ }
        exigirServidorDisponivel(page, 'ao entrar na conta'); // R545: o servidor em baixo não é uma recusa: tenta-se outra vez
        if (/** @type {any} */ (err)?.name === 'TimeoutError' && aindaNoLogin) {
            throw loginRecusado(null, false);
        }
        throw err;
    } finally { clearInterval(olhar); }
}

/**
 * Navega desde a página inicial (já autenticado) até à lista de UCs
 * onde aparece o link "Inscrições" para cada unidade curricular.
 *
 * Confirmado via codegen:
 *   1. link "Inscrições em Turmas"
 *   2. link "Selecionar"
 *   3. lista de UCs, cada uma com um link "Inscrições" (várias ocorrências)
 * @param {any} page a página do Playwright (ou um duplo de teste)
 */
async function irParaListaDeInscricoes(page) {
    observarEstadoHttp(page);
    // D60 (ronda 66): se o servidor respondeu 5xx, a página é a de erro e o link não existe; clicar nele
    // esperava os 20 s inteiros do timeout. Falha logo (a ronda seguinte tenta outra vez).
    exigirServidorDisponivel(page, 'na página inicial, antes de «Inscrições em Turmas»');
    // exact:true evita colisão com um link de "breadcrumb" que também
    // contém este texto (ex: "❯ Inscrições em Turmas") depois da 1ª visita.
    await vezDeConsultar(page);
    await page.getByRole('link', { name: 'Inscrições em Turmas', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');
    exigirServidorDisponivel(page, 'depois de «Inscrições em Turmas», antes de «Selecionar»');
    await vezDeConsultar(page);
    await page.getByRole('link', { name: 'Selecionar', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');
    await selecionarPeriodoTodos(page);
    // Aqui já estamos na página com a lista de UCs — cada uma tem um link "Inscrições".
}

/**
 * A lista tem um filtro "Período Letivo". Se não estiver em "Todos", UCs de
 * outro semestre podem não aparecer na lista e o bot diz "UC não encontrada".
 * Melhor esforço: se o filtro existir e tiver a opção "Todos", seleciona-a.
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {(...args: unknown[]) => void} [log]
 */
async function selecionarPeriodoTodos(page, log = (...a) => console.log(...a)) {
    try {
        const porLabel = page.getByLabel('Período Letivo');
        const alvo = (await porLabel.count()) > 0 ? porLabel.first() : page.locator('select').first();
        if ((await alvo.count()) === 0) return;
        const info = await alvo.evaluate((/** @type {HTMLSelectElement} */ el) => ({
            atual: el.options[el.selectedIndex] ? el.options[el.selectedIndex].text.trim() : '',
            opcoes: Array.from(el.options).map(o => o.text.trim())
        }));
        if (info.atual === 'Todos' || !info.opcoes.includes('Todos')) return;
        log(`  Período Letivo estava em "${info.atual}" — a mudar para "Todos"...`);
        await alvo.selectOption({ label: 'Todos' });
        await page.waitForLoadState('domcontentloaded').catch(() => {});
        await page.waitForTimeout(1000);
    } catch (err) {
        log(`  (não foi possível ajustar o filtro Período Letivo: ${/** @type {Error} */ (err).message})`);
    }
}

module.exports = { CODIGO_LOGIN_RECUSADO, loginFoiRecusado, loginRecusado, destinoDeConfianca, loginAutomatico, irParaListaDeInscricoes, selecionarPeriodoTodos };
