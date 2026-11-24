const { conflitos } = require('./horarios');

function otimizarOpcoes(cursos, inscritas = []) {
    let melhor = null;
    const escolha = [];

    function percorrer(indice, selecionadas, totalConflitos, preferencia) {
        if (indice === cursos.length) {
            const candidato = { opcoes: [...escolha], conflitos: totalConflitos, preferencia };
            if (!melhor || candidato.conflitos < melhor.conflitos ||
                (candidato.conflitos === melhor.conflitos && candidato.preferencia < melhor.preferencia)) melhor = candidato;
            return;
        }

        const curso = cursos[indice];
        const opcoesValidas = curso.opcoes.filter(opcao => Array.isArray(opcao.eventos) && opcao.eventos.length > 0);
        if (!opcoesValidas.length) {
            escolha.push({ uc: curso.nome, codigo: null, indice: -1, semEventos: true });
            percorrer(indice + 1, selecionadas, totalConflitos + 1000, preferencia + 1000);
            escolha.pop();
            return;
        }

        for (const opcao of opcoesValidas) {
            const conflitosExistentes = conflitos(opcao.eventos, inscritas).length;
            let conflitosSelecionadas = 0;
            for (const anterior of selecionadas) conflitosSelecionadas += conflitos(opcao.eventos, anterior.eventos).length;
            const indiceOriginal = curso.opcoes.indexOf(opcao);
            escolha.push({ uc: curso.nome, codigo: opcao.codigo, indice: indiceOriginal, semEventos: false });
            percorrer(indice + 1, [...selecionadas, opcao], totalConflitos + conflitosExistentes + conflitosSelecionadas, preferencia + indiceOriginal);
            escolha.pop();
        }
    }

    percorrer(0, [], 0, 0);
    if (!melhor) return { opcoes: [], conflitos: 0, preferencia: 0, semConflitos: true };
    return { ...melhor, semConflitos: melhor.conflitos === 0 };
}

module.exports = { otimizarOpcoes };
