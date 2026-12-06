'use strict';
/**
 * P2d-1 (C3.11, D278): os custos do conjunto do horário. Ao contrário dos custos por turma (dia livre, janela, ordem) e por par de turmas (sobreposições),
 * estes dependem de todas as aulas de um dia, por isso calculam-se sobre o horário inteiro de uma combinação:
 * - `buracoMaximo` (minutos): cada buraco entre duas aulas seguidas do mesmo dia maior do que isto pesa `pesos.buraco` (uma vez por buraco, não por minuto);
 * - `maxHorasPorDia` (horas): cada dia com mais horas de aulas do que isto pesa `pesos.diaCarregado` (aulas sobrepostas contam uma vez);
 * - `almocoLivre` (`{ inicio, fim, minutos }`): cada dia com aulas em que não sobram `minutos` livres SEGUIDOS dentro da janela pesa `pesos.almoco`.
 * P2e-1 (D294 a D297): `mudancaEdificioMax` (minutos): duas aulas seguidas do mesmo dia, com um intervalo até isso e edifícios diferentes, pesam `pesos.edificio`
 * (por ocorrência). O edifício vem do título do evento, `TURMA(edifício - sala)`; um título sem edifício não conta e dá uma linha «Aviso: …» (nunca se adivinha).
 * Cada dia conta por data, como os outros custos (que contam por aula): uma semana a mais com o mesmo buraco pesa outra vez. Sem nenhuma destas
 * preferências nada pesa e o resultado é o de sempre. As horas indisponíveis (`id: 'indisponivel'`) não são aulas e não contam aqui; as aulas já inscritas contam.
 * Puro, sem ficheiros. O limite inferior destes custos é 0, e é por isso que a pesquisa com poda só os conta nas folhas.
 *
 * @typedef {{ inicio: string, fim: string, minutos: number }} AlmocoLivre
 * @typedef {{ buracoMaximo?: number, maxHorasPorDia?: number, almocoLivre?: AlmocoLivre, mudancaEdificioMax?: number }} PreferenciasDoConjunto
 * @typedef {{ buraco: number, diaCarregado: number, almoco: number, edificio: number }} PesosDoConjunto
 */

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** «HH:MM» em minutos desde a meia-noite, ou `null` se não for uma hora válida. */
function minutosDaHora(/** @type {unknown} */ hora) {
    const m = /^(\d{2}):(\d{2})$/.exec(typeof hora === 'string' ? hora : '');
    return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}

const doisDigitos = (/** @type {number} */ n) => String(n).padStart(2, '0');
const hhmm = (/** @type {number} */ minutos) => `${doisDigitos(Math.floor(minutos / 60))}:${doisDigitos(minutos % 60)}`;
const horasEMinutos = (/** @type {number} */ minutos) => `${Math.floor(minutos / 60)}h${doisDigitos(minutos % 60)}`;

/** O edifício de um título do feed, `TURMA(edifício - sala)`: o que está antes do « - » no último parêntesis; `null` se não houver. */
function edificioDoTitulo(/** @type {unknown} */ titulo) {
    const m = /\(([^()]*?)\s+-\s+[^()]*\)\s*$/.exec(typeof titulo === 'string' ? titulo : '');
    return m && m[1].trim() ? m[1].trim() : null;
}

/** P2e-2b (D300): o nome de um docente para comparar, inteiro, sem maiúsculas, acentos nem espaços a mais. */
function normalizarNome(/** @type {unknown} */ nome) {
    return String(nome ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Os erros de `preferenciasHorario.docentes` (`{ preferidos?: string[], evitar?: string[] }`); lista vazia se estiver certo ou ausente. */
function validarDocentes(/** @type {any} */ docentes) {
    if (docentes === undefined) return [];
    if (!docentes || typeof docentes !== 'object' || Array.isArray(docentes)) return ['preferenciasHorario.docentes tem de ser um objeto { preferidos, evitar }.'];
    /** @type {string[]} */
    const erros = [];
    for (const chave of ['preferidos', 'evitar']) {
        const lista = docentes[chave];
        if (lista === undefined) continue;
        if (!Array.isArray(lista) || lista.some(n => typeof n !== 'string' || !normalizarNome(n))) erros.push(`preferenciasHorario.docentes.${chave} tem de ser uma lista de nomes (texto não vazio).`);
    }
    return erros;
}

/**
 * O custo de docentes de uma turma e os motivos (sem o nome, D299): `docenteEvitar` se algum docente está a evitar; `docentePreferido` se há preferidos,
 * a turma tem docentes conhecidos e nenhum é preferido. Uma turma sem docentes conhecidos não pesa.
 * @param {string[] | undefined} docentesDaTurma
 * @param {any} docentes
 * @param {{ docentePreferido: number, docenteEvitar: number }} pesos
 */
function custoDeDocentes(docentesDaTurma, docentes, pesos) {
    const nomes = (Array.isArray(docentesDaTurma) ? docentesDaTurma : []).map(normalizarNome);
    if (!docentes || !nomes.length) return { pontuacao: 0, motivos: /** @type {string[]} */ ([]) };
    const evitar = new Set((docentes.evitar || []).map(normalizarNome));
    const preferidos = new Set((docentes.preferidos || []).map(normalizarNome));
    let pontuacao = 0;
    /** @type {string[]} */
    const motivos = [];
    if (nomes.some(n => evitar.has(n))) { pontuacao += pesos.docenteEvitar; motivos.push('docente a evitar'); }
    if (preferidos.size && !nomes.some(n => preferidos.has(n))) { pontuacao += pesos.docentePreferido; motivos.push('sem docente preferido'); }
    return { pontuacao, motivos };
}

/** Alguma das três preferências está ligada? */
function temCustosDoDia(/** @type {any} */ preferencias) {
    return !!preferencias && (preferencias.buracoMaximo !== undefined || preferencias.maxHorasPorDia !== undefined || preferencias.almocoLivre !== undefined || preferencias.mudancaEdificioMax !== undefined);
}

/**
 * Os erros (em português, um por problema) das três preferências; lista vazia se estiverem certas ou ausentes.
 * @param {any} preferencias
 * @returns {string[]}
 */
function validarCustosDoDia(preferencias) {
    /** @type {string[]} */
    const erros = [];
    if (!preferencias || typeof preferencias !== 'object') return erros;
    const { buracoMaximo, maxHorasPorDia, almocoLivre, mudancaEdificioMax } = preferencias;
    if (mudancaEdificioMax !== undefined && (typeof mudancaEdificioMax !== 'number' || !Number.isFinite(mudancaEdificioMax) || mudancaEdificioMax < 0)) {
        erros.push('preferenciasHorario.mudancaEdificioMax tem de ser um número de minutos, zero ou mais.');
    }
    if (buracoMaximo !== undefined && (typeof buracoMaximo !== 'number' || !Number.isFinite(buracoMaximo) || buracoMaximo < 0)) {
        erros.push('preferenciasHorario.buracoMaximo tem de ser um número de minutos, zero ou mais.');
    }
    if (maxHorasPorDia !== undefined && (typeof maxHorasPorDia !== 'number' || !Number.isFinite(maxHorasPorDia) || maxHorasPorDia <= 0 || maxHorasPorDia > 24)) {
        erros.push('preferenciasHorario.maxHorasPorDia tem de ser um número de horas maior do que zero e até 24.');
    }
    if (almocoLivre !== undefined) {
        if (!almocoLivre || typeof almocoLivre !== 'object' || Array.isArray(almocoLivre)) {
            erros.push('preferenciasHorario.almocoLivre tem de ser um objeto { inicio, fim, minutos }.');
        } else {
            const inicio = minutosDaHora(almocoLivre.inicio);
            const fim = minutosDaHora(almocoLivre.fim);
            if (inicio === null || fim === null || inicio >= fim) erros.push('preferenciasHorario.almocoLivre precisa de início e fim válidos (HH:MM), com início anterior ao fim.');
            const { minutos } = almocoLivre;
            if (typeof minutos !== 'number' || !Number.isFinite(minutos) || minutos <= 0 || (inicio !== null && fim !== null && inicio < fim && minutos > fim - inicio)) {
                erros.push('preferenciasHorario.almocoLivre.minutos tem de ser um número maior do que zero e que caiba na janela.');
            }
        }
    }
    erros.push(...validarDocentes(preferencias.docentes));
    return erros;
}

/** Os intervalos ocupados de um dia, por ordem, com os que se sobrepõem ou se tocam juntos. */
function juntar(/** @type {{ de: number, ate: number }[]} */ intervalos) {
    const ordenados = intervalos.slice().sort((a, b) => a.de - b.de || a.ate - b.ate);
    /** @type {{ de: number, ate: number }[]} */
    const juntos = [];
    for (const i of ordenados) {
        const ultimo = juntos[juntos.length - 1];
        if (ultimo && i.de <= ultimo.ate) ultimo.ate = Math.max(ultimo.ate, i.ate);
        else juntos.push({ de: i.de, ate: i.ate });
    }
    return juntos;
}

/**
 * O custo do conjunto de um horário (as aulas escolhidas mais as já inscritas), e os motivos, um por padrão repetido («2 vezes»).
 * Dá o mesmo resultado qualquer que seja a ordem dos eventos.
 * @param {{ id?: string, inicio: number, fim: number }[]} eventos
 * @param {PreferenciasDoConjunto} preferencias
 * @param {PesosDoConjunto} pesos
 * @returns {{ pontuacao: number, motivos: string[] }}
 */
function custosDoDia(eventos, preferencias, pesos) {
    if (!temCustosDoDia(preferencias)) return { pontuacao: 0, motivos: [] };
    /** @type {Map<number, { de: number, ate: number }[]>} */
    const porDia = new Map();
    /** @type {Map<number, { de: number, ate: number, edificio: string | null }[]>} */
    const aulasPorDia = new Map();
    for (const e of eventos) {
        if (e.id === 'indisponivel' || !Number.isFinite(e.inicio) || !Number.isFinite(e.fim) || e.fim <= e.inicio) continue;
        const dia = Math.floor(e.inicio / 1440);
        if (!porDia.has(dia)) porDia.set(dia, []);
        /** @type {{ de: number, ate: number }[]} */ (porDia.get(dia)).push({ de: e.inicio - dia * 1440, ate: e.fim - dia * 1440 });
        if (!aulasPorDia.has(dia)) aulasPorDia.set(dia, []);
        /** @type {any[]} */ (aulasPorDia.get(dia)).push({ de: e.inicio - dia * 1440, ate: e.fim - dia * 1440, edificio: edificioDoTitulo(/** @type {any} */ (e).titulo) });
    }
    const { buracoMaximo, maxHorasPorDia, almocoLivre, mudancaEdificioMax } = preferencias;
    const janelaDe = almocoLivre ? /** @type {number} */ (minutosDaHora(almocoLivre.inicio)) : 0;
    const janelaAte = almocoLivre ? /** @type {number} */ (minutosDaHora(almocoLivre.fim)) : 0;

    let pontuacao = 0;
    /** @type {Map<string, { texto: string, vezes: number }>} */
    const motivos = new Map();
    const pesar = (/** @type {number} */ peso, /** @type {string} */ texto) => {
        pontuacao += peso;
        const visto = motivos.get(texto);
        if (visto) visto.vezes++; else motivos.set(texto, { texto, vezes: 1 });
    };

    for (const dia of [...porDia.keys()].sort((a, b) => a - b)) {
        const nome = DIAS[new Date(dia * 1440 * 60000).getUTCDay()];
        const juntos = juntar(/** @type {{ de: number, ate: number }[]} */ (porDia.get(dia)));
        if (buracoMaximo !== undefined) {
            for (let i = 1; i < juntos.length; i++) {
                const buraco = juntos[i].de - juntos[i - 1].ate;
                if (buraco > buracoMaximo) pesar(pesos.buraco, `buraco de ${buraco} min (${nome} ${hhmm(juntos[i - 1].ate)}–${hhmm(juntos[i].de)})`);
            }
        }
        if (maxHorasPorDia !== undefined) {
            const total = juntos.reduce((soma, i) => soma + (i.ate - i.de), 0);
            if (total > maxHorasPorDia * 60) pesar(pesos.diaCarregado, `dia pesado: ${nome} com ${horasEMinutos(total)} de aulas`);
        }
        if (mudancaEdificioMax !== undefined) {
            const aulas = /** @type {{ de: number, ate: number, edificio: string | null }[]} */ (aulasPorDia.get(dia)).slice().sort((a, b) => a.de - b.de || a.ate - b.ate || String(a.edificio).localeCompare(String(b.edificio)));
            for (let i = 0; i < aulas.length; i++) {
                if (aulas[i].edificio === null) { pesar(0, `Aviso: aula sem edifício no título (${nome} ${hhmm(aulas[i].de)}); não conta como mudança de edifício`); continue; }
                const antes = aulas[i - 1];
                if (!antes || antes.edificio === null || antes.edificio === aulas[i].edificio) continue;
                if (aulas[i].de - antes.ate <= mudancaEdificioMax) pesar(pesos.edificio, `mudança de edifício ${antes.edificio} → ${aulas[i].edificio} (${nome} ${hhmm(antes.ate)}–${hhmm(aulas[i].de)})`);
            }
        }
        if (almocoLivre) {
            // o maior trecho livre dentro da janela: o que sobra entre as aulas, cortadas à janela
            let livreMaximo = 0, cursor = janelaDe;
            for (const i of juntos) {
                if (i.ate <= janelaDe || i.de >= janelaAte) continue;
                livreMaximo = Math.max(livreMaximo, Math.max(i.de, janelaDe) - cursor);
                cursor = Math.max(cursor, Math.min(i.ate, janelaAte));
            }
            livreMaximo = Math.max(livreMaximo, janelaAte - cursor);
            if (livreMaximo < almocoLivre.minutos) pesar(pesos.almoco, `sem ${almocoLivre.minutos} min livres entre ${almocoLivre.inicio} e ${almocoLivre.fim} na ${nome}`);
        }
    }
    return { pontuacao, motivos: [...motivos.values()].map(m => (m.vezes > 1 ? `${m.texto} (${m.vezes} vezes)` : m.texto)) };
}

module.exports = { custosDoDia, validarCustosDoDia, temCustosDoDia, edificioDoTitulo, normalizarNome, validarDocentes, custoDeDocentes };
