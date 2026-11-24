const { linhasDaTurma } = require('./nucleo');

function limitarIntervaloSegundos(valor) {
    const segundos = Number(valor);
    return Math.max(30, Number.isFinite(segundos) && segundos > 0 ? segundos : 60);
}

async function consultarDisponibilidade(page, uc) {
    const disponiveis = [];
    for (const codigo of uc.opcoes) {
        const linhas = await linhasDaTurma(page, codigo);
        for (const linha of linhas) {
            const checkbox = linha.locator('input[name="inscrever"]');
            if (await checkbox.count() > 0 && !(await checkbox.first().isDisabled())) {
                disponiveis.push(codigo);
                break;
            }
        }
    }
    return [...new Set(disponiveis)];
}

module.exports = { limitarIntervaloSegundos, consultarDisponibilidade };
