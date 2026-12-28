/**
 * Leitura de horários e deteção de sobreposições (só leitura, não altera nada).
 *
 * Dados reais (confirmado em 23/11/2026): a página de cada UC pede ao servidor
 *   inscrever.do?method=actualizaDados&start=<ms>&end=<ms>
 * e recebe um JSON com TODAS as aulas das turmas dessa UC, mais as aulas das
 * turmas em que o aluno JÁ está inscrito noutras UCs (className
 * "classeHorario2"). O "Ver Horário" da página só mostra/esconde esses eventos
 * no browser — não grava nada no servidor.
 */

const { comLimite } = require('./limite');

/** R565: o código da cadeira entre parênteses no fim: tem sempre um número, e pode ter letras. */
const CODIGO_NO_FIM = /\s*\((?=[^()]*\d)[\w.-]{1,20}\)\s*$/;

const DIAS_PT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/**
 * @typedef {{ id: string, turma: string | null, uc: string, titulo: string, inicioStr: string, fimStr: string, inicio: number, fim: number, inscrita: boolean }} EventoHorario
 */

/** @type {Record<string, number>} */
const ORDEM_DIA = { seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, 'sáb': 6, dom: 7 };

/** @param {string | null | undefined} texto */
function normalizar(texto) {
    return (texto || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** @param {string | null | undefined} str */
function minutos(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(str || '');
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : NaN;
}

/**
 * O tipo de uma turma tirado do código: as letras antes do primeiro número («TP1A», «TP 1», «PL1.2»). R565: a página diz o tipo; isto é para quando só há o código.
 * @param {string | null | undefined} codigo
 */
function tipoTurma(codigo) {
    return (codigo || '').replace(/\d.*$/, '').replace(/[\s.\-]+$/, '').toUpperCase();
}

/** R565 (D496): o tipo que a página deu à turma; sem ele, o do código. @param {{ codigo?: string, tipo?: string } | null | undefined} turma */
const tipoDaTurma = turma => turma?.tipo || tipoTurma(turma?.codigo);

/**
 * Converte um evento do feed num objeto simples.
 * @param {any} e
 * @returns {EventoHorario}
 */
function interpretarEvento(e) {
    e = e && typeof e === 'object' ? e : {};
    const texto = (/** @type {unknown} */ valor) => typeof valor === 'string' ? valor : '';
    const turma = (/Turma:\s*<\/b>\s*([^<]+)/i.exec(texto(e.text)) || [])[1]?.replace(/\s+/g, ' ').trim() || null;
    return {
        id: String(e.id ?? ''),
        turma,
        uc: normalizar(texto(e.description).replace(CODIGO_NO_FIM, '')),
        titulo: texto(e.title),
        inicioStr: texto(e.start),
        fimStr: texto(e.end),
        inicio: minutos(texto(e.start)),
        fim: minutos(texto(e.end)),
        inscrita: /classeHorario2/.test(texto(e.className))
    };
}

/**
 * P2e-2a (D298): os docentes de uma aula do feed, do «Docente(s):» do texto, separados por « e », sem espaços nem repetidos. Sem o rótulo, lista vazia.
 * Dados de terceiros (D299): só ficam no retrato local; nada que se mostre ou se escreva fora dele os pode levar.
 * @param {any} e
 * @returns {string[]}
 */
function docentesDoEvento(e) {
    const texto = e && typeof e === 'object' && typeof e.text === 'string' ? e.text : '';
    const bruto = (/Docente\(s\):\s*<\/b>\s*([^<]*)/i.exec(texto) || [])[1] || '';
    return [...new Set(bruto.split(/\s+e\s+/).map(n => n.replace(/\s+/g, ' ').trim()).filter(Boolean))];
}

/**
 * Corre dentro da página de uma UC e pede o feed de `semanas` semanas a
 * partir da semana atual (em blocos de 6, como faz a vista "Mês"). Devolve-o
 * tal como o servidor o devolve (sem interpretar nem tirar duplicados).
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {number} [semanas]
 * @param {{ blocoMs?: number }} [opcoes] `blocoMs` (R546): o que se espera por cada bloco. Por omissão há folga; quem está a meio de uma inscrição pede menos
 */
async function obterFeedBruto(page, semanas = 24, { blocoMs = 30_000 } = {}) {
    return comLimite(Promise.resolve(page.evaluate(async (/** @type {{ semanas: number, blocoMs: number }} */ { semanas, blocoMs }) => {
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const segunda = new Date(hoje);
        segunda.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));
        /** @type {Promise<any[]>[]} */
        const blocos = []; // R546: ao mesmo tempo (eram uns a seguir aos outros) e com limite: um que não responda não prende o bot
        const BLOCO = 6;
        for (let w = 0; w < semanas; w += BLOCO) {
            const ini = new Date(segunda);
            ini.setDate(segunda.getDate() + 7 * w);
            const fim = new Date(segunda);
            fim.setDate(segunda.getDate() + 7 * Math.min(w + BLOCO, semanas));
            const url = 'inscrever.do?method=actualizaDados&start=' + ini.getTime() + '&end=' + fim.getTime();
            blocos.push((async () => {
                const resp = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(blocoMs) });
                if (!resp.ok) throw new Error('HTTP ' + resp.status + ' no feed de horários');
                const dados = await resp.json();
                return Array.isArray(dados) ? dados : [];
            })());
        }
        return (await Promise.all(blocos)).flat();
    }, { semanas, blocoMs })), blocoMs + 4000, 'os horários');
}

/**
 * O feed já interpretado e sem eventos repetidos.
 * D302: com `comDocentes` cada evento leva `docentes` (dados de terceiros, D299: só a pedido, para os nomes não irem parar a outros sítios).
 * @param {any} page a página do Playwright (ou um duplo de teste)
 * @param {number} [semanas]
 * @param {{ comDocentes?: boolean, blocoMs?: number }} [opcoes]
 */
async function obterEventos(page, semanas = 24, { comDocentes = false, blocoMs } = {}) {
    const brutos = await obterFeedBruto(page, semanas, { blocoMs });

    const vistos = new Set();
    const eventos = [];
    for (const b of brutos) {
        const chave = `${b.id}|${b.start}`;
        if (vistos.has(chave)) continue;
        vistos.add(chave);
        const e = interpretarEvento(b);
        if (!Number.isNaN(e.inicio) && !Number.isNaN(e.fim)) eventos.push(comDocentes ? { ...e, docentes: docentesDoEvento(b) } : e);
    }
    return eventos;
}

/**
 * Sobreposições entre dois conjuntos de eventos, agrupadas por dia da semana/hora.
 * @param {Array<Record<string, any>>} A
 * @param {Array<Record<string, any>>} B
 */
function conflitos(A, B) {
    const grupos = new Map();
    for (const a of A) {
        for (const b of B) {
            if (!(a.inicio < b.fim && b.inicio < a.fim)) continue;
            const dia = DIAS_PT[new Date(a.inicio * 60000).getUTCDay()];
            const horaA = `${a.inicioStr.slice(11, 16)}–${a.fimStr.slice(11, 16)}`;
            const horaB = `${b.inicioStr.slice(11, 16)}–${b.fimStr.slice(11, 16)}`;
            const nomeB = b.titulo.split('(')[0];
            const chave = `${dia}|${horaA}|${nomeB}|${horaB}`;
            const data = a.inicioStr.slice(0, 10);
            if (!grupos.has(chave)) grupos.set(chave, { dia, horaA, nomeB, horaB, vezes: 0, primeira: data });
            const g = grupos.get(chave);
            g.vezes++;
            if (data < g.primeira) g.primeira = data;
        }
    }
    return [...grupos.values()].sort((x, y) => ORDEM_DIA[x.dia] - ORDEM_DIA[y.dia] || x.horaA.localeCompare(y.horaA));
}

/**
 * Só considera confirmação um evento da UC/turma pedida marcado como inscrito pelo servidor.
 * @param {Array<Record<string, any>>} eventos
 * @param {string | null | undefined} nomeUc
 * @param {string | null | undefined} codigoTurma
 */
function confirmarEventoInscrito(eventos, nomeUc, codigoTurma) {
    const ucNormalizada = normalizar(nomeUc);
    return eventos.some(evento => evento.inscrita &&
        evento.turma === codigoTurma && normalizar(evento.uc) === ucNormalizada);
}

/**
 * Avalia sobreposições nas opções de reserva (a partir da segunda opção).
 * @param {Array<Record<string, any>>} eventos
 * @param {string | null | undefined} nomeUc
 * @param {string | null | undefined} codigoTurma
 * @param {number} indiceOpcao
 * @param {string} [comportamento]
 */
function avaliarOpcaoReserva(eventos, nomeUc, codigoTurma, indiceOpcao, comportamento = 'avisar') {
    if (indiceOpcao < 1 || comportamento === 'ignorar') return { conflitos: [], saltar: false };
    const ucNormalizada = normalizar(nomeUc);
    const candidata = eventos.filter(evento => !evento.inscrita && evento.turma === codigoTurma && normalizar(evento.uc) === ucNormalizada);
    const inscritas = eventos.filter(evento => evento.inscrita);
    const encontrados = conflitos(candidata, inscritas);
    return { conflitos: encontrados, saltar: comportamento === 'saltar' && encontrados.length > 0 };
}

/**
 * "seg 09:00–11:00, qua 09:00–11:00"
 * @param {Array<Record<string, any>>} eventos
 */
function resumoSlots(eventos) {
    const slots = new Set();
    for (const e of eventos) {
        const dia = DIAS_PT[new Date(e.inicio * 60000).getUTCDay()];
        slots.add(`${dia} ${e.inicioStr.slice(11, 16)}–${e.fimStr.slice(11, 16)}`);
    }
    return [...slots].sort((a, b) => ORDEM_DIA[a.split(' ')[0]] - ORDEM_DIA[b.split(' ')[0]] || a.localeCompare(b)).join(', ');
}

module.exports = {
    obterFeedBruto, normalizar, tipoTurma, tipoDaTurma, interpretarEvento, docentesDoEvento, obterEventos, conflitos, confirmarEventoInscrito, avaliarOpcaoReserva, resumoSlots };
