// C2 (decisão 9 da R440): um segundo caminho para as duas peças que o ensaio de mudanças (C1) mostrou partirem.
//  - A linha da turma: o caminho principal (`linhasDaTurma`, em nucleo.js) lê a 1.ª célula; este lê a coluna
//    cujo cabeçalho é «Turma». Serve quando a 1.ª célula deixou de ter o código.
//  - A caixa de inscrição: o principal procura `input[name="inscrever"]`; este lê a coluna cujo cabeçalho é
//    «Inscrever». Serve quando a caixa mudou de nome.
// Os dois só se usam quando o principal não encontra nada, e quem os usa (`selecionarTurma`) só age se o id da
// caixa concordar com o da caixa do horário da mesma linha (`idsDaLinha`): é esse acordo que torna o segundo
// caminho seguro. Sem termo de comparação, para.

/**
 * Linhas folha (com caixa) cuja célula na coluna «Turma» é exatamente o código.
 * @param {any} page
 * @param {string} codigoTurma
 * @returns {Promise<any[]>}
 */
async function linhasPelaColunaTurma(page, codigoTurma) {
    try { return await linhasPelaColunaTurmaSemRede(page, codigoTurma); } catch (_) { return []; }
}

/**
 * @param {any} page
 * @param {string} codigoTurma
 * @returns {Promise<any[]>}
 */
async function linhasPelaColunaTurmaSemRede(page, codigoTurma) {
    const folhas = page.locator('tr')
        .filter({ hasNot: page.locator('tr') })
        .filter({ has: page.locator('input[type="checkbox"], input[type="radio"]') });
    /** @type {number[]} */
    const indices = await folhas.evaluateAll((/** @type {HTMLTableRowElement[]} */ linhas, /** @type {string} */ codigo) => {
        // Texto da célula sem as notas em <sup>, como em `linhasDaTurma` (sem eval: o site pode ter CSP).
        const texto = (/** @type {Element} */ celula) => {
            const c = /** @type {Element} */ (celula.cloneNode(true));
            c.querySelectorAll('sup').forEach(n => n.remove());
            return (c.textContent || '').trim();
        };
        const escapado = codigo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const exato = new RegExp(`^\\s*${escapado}\\s*$`, 'i');
        /** @type {number[]} */
        const achadas = [];
        linhas.forEach((linha, i) => {
            const tabela = linha.closest('table');
            if (!tabela) return;
            const cabecalho = [...tabela.rows].find(r => r.querySelector(':scope > th'));
            if (!cabecalho) return;
            const k = [...cabecalho.cells].findIndex(c => texto(c) === 'Turma');
            if (k >= 0 && linha.cells[k] && exato.test(texto(linha.cells[k]))) achadas.push(i);
        });
        return achadas;
    }, codigoTurma).catch(() => []);
    return indices.map(i => folhas.nth(i));
}

/**
 * A coluna (índice) cujo cabeçalho é `nome`, na tabela da linha; -1 se não houver.
 * @param {any} linha
 * @param {string} nome
 * @returns {Promise<number>}
 */
async function colunaDaTabela(linha, nome) {
    if (typeof linha?.evaluate !== 'function') return -1;
    return linha.evaluate((/** @type {HTMLTableRowElement} */ tr, /** @type {string} */ procurado) => {
        const tabela = tr.closest('table');
        const cabecalho = tabela && [...tabela.rows].find(r => r.querySelector(':scope > th'));
        return cabecalho ? [...cabecalho.cells].findIndex(c => (c.textContent || '').trim() === procurado) : -1;
    }, nome).catch(() => -1);
}

/**
 * As caixas da célula da coluna «Inscrever» desta linha (locator), ou null se a tabela não tiver essa coluna.
 * @param {any} linha
 */
async function caixasPelaColunaInscrever(linha) {
    const k = await colunaDaTabela(linha, 'Inscrever');
    if (k < 0) return null;
    return { caixas: linha.locator(`xpath=./*[${k + 1}]//input[@type="checkbox" or @type="radio"]`), coluna: k };
}

/**
 * Quantas caixas estão marcadas na coluna `k` da tabela da linha.
 * @param {any} linha
 * @param {number} k
 * @returns {Promise<number>}
 */
async function marcadasNaColuna(linha, k) {
    if (typeof linha?.evaluate !== 'function') return -1;
    return linha.evaluate((/** @type {HTMLTableRowElement} */ tr, /** @type {number} */ coluna) => {
        const tabela = tr.closest('table');
        if (!tabela) return 0;
        return [...tabela.rows].filter(r => r.cells[coluna]?.querySelector('input:checked')).length;
    }, k).catch(() => -1);
}

/**
 * Compara o id da caixa de inscrição com o da caixa do horário da mesma linha (no HTML real, o mesmo id de turma).
 * @param {any} linha
 * @param {any} caixa
 * @returns {Promise<'concordam' | 'discordam' | 'sem-termo'>}
 */
async function idsDaLinha(linha, caixa) {
    try {
        const horario = linha.locator('input[name="visibilidade"]');
        if ((await horario.count()) !== 1) return 'sem-termo';
        const valor = await caixa.getAttribute('value');
        const valorHorario = await horario.first().getAttribute('value');
        if (!valor || !valorHorario) return 'sem-termo';
        return valor === valorHorario ? 'concordam' : 'discordam';
    } catch (_) {
        return 'sem-termo';
    }
}

module.exports = { linhasPelaColunaTurma, caixasPelaColunaInscrever, marcadasNaColuna, idsDaLinha };
