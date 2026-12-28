'use strict';
/** R564: porque é que uma leitura do InforEstudante não ficou completa, por extenso. Os códigos internos nunca chegam ao ecrã nem aos avisos. */

/** @type {Record<string, string>} */
const FRASES = {
    'agendador-ativo': 'o agendador está em execução e a conta só permite uma sessão',
    'lista-falhou': 'não foi possível abrir a lista de inscrições',
    'sem-tabela': 'a lista de inscrições não foi reconhecida',
    'leitura-falhou': 'não foi possível abrir a página de uma das cadeiras',
    sessao_expirada: 'a sessão no InforEstudante terminou a meio da leitura',
    multiplos_separadores: 'o InforEstudante está aberto noutro separador ou noutro browser',
    servico_indisponivel: 'o InforEstudante está temporariamente indisponível'
};

/** Um motivo que não está aqui já é uma frase (o do calendário, por exemplo). @param {string | null | undefined} motivo @param {string[]} [cadeiras] as que não se leram */
function fraseDaLeitura(motivo, cadeiras = []) {
    if (motivo === 'leitura-falhou' && cadeiras.length) return `não foi possível abrir a página de ${cadeiras.join(', ')}`;
    return FRASES[motivo ?? ''] ?? motivo ?? 'motivo desconhecido';
}

/** Os nomes das cadeiras cuja página não se leu. @param {any} retrato */
function cadeirasPorLer(retrato) {
    const codigos = new Set((retrato?.avisos ?? []).filter((/** @type {any} */ a) => a.motivo === 'leitura-falhou').map((/** @type {any} */ a) => a.uc));
    return /** @type {{ codigo: string, nome: string, regime?: string }[]} */ ((retrato?.ucs ?? []).filter((/** @type {any} */ u) => codigos.has(u.codigo)));
}

module.exports = { fraseDaLeitura, cadeirasPorLer };
