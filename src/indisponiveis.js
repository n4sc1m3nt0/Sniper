'use strict';
/**
 * P2c-1 (D278, D282): as horas indisponíveis, a primeira restrição dura do planeador. São blocos semanais (dia da semana, início, fim e um nome
 * opcional, por exemplo um emprego) que nenhuma turma proposta pode tocar. Em vez de uma regra nova dentro da procura, cada bloco vira uma aula
 * fixa («Indisponível: nome») em cada data em que há aulas nesse dia da semana, e a proposta junta-a às aulas já inscritas: uma turma que a
 * toque conta como sobreposição (a escolhida foge-lhe, a alternativa sai, e sem saída a proposta é recusada e diz qual bloco).
 * Puro: não lê ficheiros. O `.ics` do utilizador (P2c-2) vai dar os mesmos blocos, mas datados.
 *
 * @typedef {{ dia: string, inicio: string, fim: string, nome?: string }} Indisponivel
 */

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** «HH:MM» em minutos desde a meia-noite, ou `null` se não for uma hora válida. */
function minutosDaHora(/** @type {unknown} */ hora) {
    const m = /^(\d{2}):(\d{2})$/.exec(typeof hora === 'string' ? hora : '');
    return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}

/**
 * Os erros (em português, um por problema) de `preferenciasHorario.indisponiveis`; lista vazia se estiver certa ou ausente.
 * @param {unknown} lista
 * @returns {string[]}
 */
function validarIndisponiveis(lista) {
    if (lista === undefined) return [];
    if (!Array.isArray(lista)) return ['preferenciasHorario.indisponiveis tem de ser uma lista.'];
    /** @type {string[]} */
    const erros = [];
    lista.forEach((bloco, i) => {
        const campo = `preferenciasHorario.indisponiveis[${i}]`;
        if (!bloco || typeof bloco !== 'object' || Array.isArray(bloco)) { erros.push(`${campo} tem de ser um objeto.`); return; }
        if (!DIAS.includes(bloco.dia)) erros.push(`${campo}.dia só pode ser seg, ter, qua, qui, sex, sáb ou dom.`);
        const inicio = minutosDaHora(bloco.inicio);
        const fim = minutosDaHora(bloco.fim);
        if (inicio === null || fim === null || inicio >= fim) erros.push(`${campo} precisa de início e fim válidos (HH:MM), com início anterior ao fim.`);
        if (bloco.nome !== undefined && typeof bloco.nome !== 'string') erros.push(`${campo}.nome tem de ser texto.`);
    });
    return erros;
}

/**
 * Cada bloco como aula fixa em cada data (de entre as das `aulas`) que cai no seu dia da semana. Só dá eventos nas datas em que há aulas, que são as
 * únicas em que uma sobreposição conta. Os eventos têm a forma do feed (`inicio` e `fim` em minutos, `inicioStr` e `fimStr`, `titulo`), para o `conflitos`.
 * @param {Indisponivel[] | undefined} indisponiveis
 * @param {{ inicioStr?: string }[]} aulas
 */
function eventosIndisponiveis(indisponiveis, aulas) {
    if (!Array.isArray(indisponiveis) || indisponiveis.length === 0) return [];
    const datas = [...new Set(aulas.map(a => (typeof a.inicioStr === 'string' ? a.inicioStr.slice(0, 10) : '')).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
    return datas.flatMap(data => {
        const [ano, mes, dia] = data.split('-').map(Number);
        const diaDaSemana = DIAS[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()];
        return indisponiveis.filter(b => b.dia === diaDaSemana).map(b => {
            const de = /** @type {number} */ (minutosDaHora(b.inicio));
            const ate = /** @type {number} */ (minutosDaHora(b.fim));
            return {
                id: 'indisponivel', turma: null, uc: '', titulo: b.nome ? `Indisponível: ${b.nome}` : 'Indisponível',
                inicioStr: `${data} ${b.inicio}`, fimStr: `${data} ${b.fim}`,
                inicio: Date.UTC(ano, mes - 1, dia, Math.floor(de / 60), de % 60) / 60000, fim: Date.UTC(ano, mes - 1, dia, Math.floor(ate / 60), ate % 60) / 60000,
                inscrita: true
            };
        });
    });
}

/**
 * P2c-2b: as horas ocupadas lidas de um `.ics` (`lerIcs`, hora de parede de Lisboa «AAAA-MM-DD HH:MM») como aulas fixas com a forma do feed, para o
 * `conflitos`, com o título «Indisponível: nome» como as horas escritas à mão.
 * @param {{ nome?: string, inicioStr: string, fimStr: string }[]} horas
 */
function eventosDeHoras(horas) {
    const minutos = (/** @type {string} */ str) => {
        const [data, hora] = str.split(' ');
        const [ano, mes, dia] = data.split('-').map(Number);
        const [h, m] = hora.split(':').map(Number);
        return Date.UTC(ano, mes - 1, dia, h, m) / 60000;
    };
    return horas.map(h => ({
        id: 'indisponivel', turma: null, uc: '', titulo: h.nome ? `Indisponível: ${h.nome}` : 'Indisponível',
        inicioStr: h.inicioStr, fimStr: h.fimStr, inicio: minutos(h.inicioStr), fim: minutos(h.fimStr), inscrita: true
    }));
}

module.exports = { validarIndisponiveis, eventosIndisponiveis, eventosDeHoras };
