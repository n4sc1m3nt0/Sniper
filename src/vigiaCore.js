const { linhasDaTurma } = require('./nucleo');
const { linhasPelaColunaTurma, caixasPelaColunaInscrever } = require('./segundoCaminho');

/**
 * @param {unknown} valor
 * @returns {number}
 */
function limitarIntervaloSegundos(valor) {
    const segundos = Number(valor);
    return Math.max(30, Number.isFinite(segundos) && segundos > 0 ? segundos : 60);
}

/**
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {{ opcoes: string[] }} uc
 * @returns {Promise<string[]>}
 */
async function consultarDisponibilidade(page, uc) {
    const disponiveis = [];
    for (const codigo of uc.opcoes) {
        let linhas = await linhasDaTurma(page, codigo);
        if (linhas.length === 0) linhas = await linhasPelaColunaTurma(page, codigo);
        for (const linha of linhas) {
            let checkbox = linha.locator('input[name="inscrever"]');
            // R547: o segundo caminho da inscrição (C2). Sem ele, uma caixa que mudasse de nome passava por «sem vagas». Aqui só se lê: quem grava confere os ids.
            if (await checkbox.count() === 0) checkbox = (await caixasPelaColunaInscrever(linha))?.caixas ?? checkbox;
            if (await checkbox.count() > 0 && !(await checkbox.first().isDisabled())) {
                disponiveis.push(codigo);
                break;
            }
        }
    }
    return [...new Set(disponiveis)];
}

/**
 * Quais das turmas disponíveis acabaram de ABRIR nesta UC. `abertas` guarda o que já
 * estava aberto na leitura anterior (chave «uc|turma»): uma turma que fecha sai do
 * conjunto, para que a reabertura volte a avisar. Altera `abertas`.
 * @param {Set<string>} abertas
 * @param {string} uc nome da UC
 * @param {string[]} disponiveis turmas com vaga nesta leitura
 * @returns {string[]}
 */
function transicoesDeVagas(abertas, uc, disponiveis) {
    const agora = new Set(disponiveis);
    for (const chave of [...abertas]) {
        if (chave.startsWith(`${uc}|`) && !agora.has(chave.slice(uc.length + 1))) abertas.delete(chave);
    }
    const novas = disponiveis.filter(codigo => !abertas.has(`${uc}|${codigo}`));
    for (const codigo of novas) abertas.add(`${uc}|${codigo}`);
    return novas;
}

module.exports = { limitarIntervaloSegundos, consultarDisponibilidade, transicoesDeVagas };
