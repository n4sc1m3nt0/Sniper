'use strict';
/**
 * R525 (D434): a situação de cada UC na data de hoje. O site dá, na lista de inscrições, o semestre de cada UC («1.º Semestre») e as datas de
 * início e fim das inscrições (vazias enquanto não são anunciadas); a página de cada UC diz que turmas há e em quais o aluno já está inscrito.
 * Daqui sai a fase de cada UC, o semestre a preparar e um resumo em português. Puro: recebe dados e a hora, não abre nada.
 *
 * As datas do portal são em hora de Lisboa, no feitio `{ dia: 'AAAA-MM-DD', hora: 'HH:MM' }`; comparam-se como texto com a hora de agora
 * no mesmo fuso, sem depender do fuso da máquina.
 */
const { tipoDaTurma } = require('./horarios');

const FUSO = 'Europe/Lisbon';
const ORDEM_DAS_FASES = Object.freeze({ aberta: 0, 'por-abrir': 1, 'sem-datas': 2, fechada: 3 });

/** @typedef {'aberta' | 'por-abrir' | 'sem-datas' | 'fechada'} Fase */
/** @typedef {{ dia: string, hora: string } | null | undefined} DataHora */

/** «AAAA-MM-DD HH:MM» em hora de Lisboa. @param {Date} agora */
function agoraNoPortal(agora) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(agora).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

const texto = (/** @type {DataHora} */ d) => (d ? `${d.dia} ${d.hora}` : null);
/** «30/11 às 10:00» @param {{ dia: string, hora: string }} d */
const curta = d => `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)} às ${d.hora}`;

/**
 * @param {{ inicio?: DataHora, fim?: DataHora }} uc
 * @param {Date} agora
 * @returns {Fase}
 */
function faseDaUC(uc, agora) {
    const ja = agoraNoPortal(agora);
    const inicio = texto(uc.inicio);
    const fim = texto(uc.fim);
    if (fim && fim <= ja) return 'fechada';
    if (!inicio) return 'sem-datas';
    return inicio <= ja ? 'aberta' : 'por-abrir';
}

const ORDINAIS = Object.freeze({ primeiro: 1, segundo: 2, terceiro: 3, quarto: 4 });
/**
 * R565 (D496): em que meses do ano letivo (0 a 12) decorre um regime: «2.º Semestre» é [6, 12], «3.º Trimestre» é [6, 9], «Anual» é o ano todo.
 * `null` quando o texto não o diz («Módulo A», vazio). @param {string | undefined} regime @returns {[number, number] | null}
 */
function mesesDoRegime(regime) {
    const t = String(regime ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/\banual\b/.test(t)) return [0, 12];
    const meses = /quadrimestr/.test(t) ? 4 : /bimestr/.test(t) ? 2 : /trimestr/.test(t) ? 3 : /semestr/.test(t) ? 6 : null;
    const n = Number(/\d/.exec(t)?.[0] ?? Object.entries(ORDINAIS).find(([palavra]) => t.includes(palavra))?.[1]);
    return meses && n >= 1 && n * meses <= 12 ? [(n - 1) * meses, n * meses] : null;
}
const cruzam = (/** @type {[number, number]} */ a, /** @type {[number, number]} */ b) => a[0] < b[1] && b[0] < a[1];

/** R565: dois regimes que de certeza não calham nas mesmas semanas. @param {string | undefined} a @param {string | undefined} b */
function semSemanasEmComum(a, b) {
    const [x, y] = [mesesDoRegime(a), mesesDoRegime(b)];
    return x !== null && y !== null && !cruzam(x, y);
}

/**
 * Os códigos das UCs do semestre a preparar: o da UC mais urgente que ainda não fechou (aberta, depois por abrir pela data mais cedo, depois
 * sem datas). Desse semestre entram as UCs que não fecharam. Tudo fechado: lista vazia.
 * R565 (D496): entra tudo o que calhe nesse semestre (trimestres, quadrimestres, anuais), e o que não diga quando decorre. Uma cadeira em que já há turma
 * não decide o semestre enquanto houver outra.
 * @param {{ codigo: string, regime?: string, inicio?: DataHora, fim?: DataHora, temTurma?: boolean }[]} ucs
 * @param {Date} agora
 * @returns {string[]}
 */
function ucsDoAlvo(ucs, agora) {
    const vivas = ucs.map(u => ({ u, fase: faseDaUC(u, agora) })).filter(x => x.fase !== 'fechada');
    if (!vivas.length) return [];
    // R564: uma cadeira anual acompanha o semestre a preparar; só o decide quando não há mais nenhuma.
    const anual = (/** @type {typeof vivas[number]} */ x) => /anual/i.test(x.u.regime ?? '');
    const dizQuando = (/** @type {typeof vivas[number]} */ x) => mesesDoRegime(x.u.regime) !== null;
    const queDecidem = [vivas.filter(x => !anual(x) && dizQuando(x) && !x.u.temTurma), vivas.filter(x => !anual(x) && dizQuando(x)), vivas].find(l => l.length) ?? vivas;
    const [primeira] = [...queDecidem].sort((a, b) => ORDEM_DAS_FASES[a.fase] - ORDEM_DAS_FASES[b.fase] || String(texto(a.u.inicio) ?? '').localeCompare(String(texto(b.u.inicio) ?? '')));
    const meses = mesesDoRegime(primeira.u.regime);
    if (!meses) return vivas.map(x => x.u.codigo);
    /** @type {[number, number]} */
    const semestres = [Math.floor(meses[0] / 6) * 6, Math.ceil(meses[1] / 6) * 6];
    return vivas.filter(x => { const m = mesesDoRegime(x.u.regime); return m === null || cruzam(m, semestres); }).map(x => x.u.codigo);
}

/**
 * Uma linha por semestre (pela ordem da lista): quantas UCs, em que fase estão as inscrições, quantas já têm turma e quantas ainda não têm
 * turmas publicadas.
 * @param {{ codigo: string, regime?: string, inicio?: DataHora, fim?: DataHora, pagina?: boolean, turmas?: { estado?: string }[] }[]} ucs
 * @param {Date} agora
 * @returns {string[]}
 */
function resumoDaSituacao(ucs, agora) {
    /** @type {Map<string, typeof ucs>} */
    const porRegime = new Map();
    for (const u of ucs) porRegime.set(u.regime || 'Sem semestre', [...(porRegime.get(u.regime || 'Sem semestre') ?? []), u]);
    return [...porRegime].map(([regime, lista]) => {
        const partes = [`${lista.length} UC${lista.length === 1 ? '' : 's'}`];
        const fases = lista.map(u => faseDaUC(u, agora));
        const de = (/** @type {Fase} */ f) => lista.filter((_, i) => fases[i] === f);
        const maisCedo = (/** @type {typeof lista} */ l, /** @type {'inicio' | 'fim'} */ campo) => l.map(u => u[campo]).filter(d => d).sort((a, b) => String(texto(a)).localeCompare(String(texto(b))))[0];
        if (de('aberta').length) {
            const fim = maisCedo(de('aberta'), 'fim');
            partes.push(fim ? `inscrições abertas até ${curta(fim)}` : 'inscrições abertas');
        }
        if (de('por-abrir').length) partes.push(`inscrições abrem a ${curta(/** @type {any} */ (maisCedo(de('por-abrir'), 'inicio')))}`);
        if (de('sem-datas').length) partes.push(de('sem-datas').length === lista.length ? 'datas das inscrições ainda por anunciar' : `${de('sem-datas').length} com as datas por anunciar`);
        if (de('fechada').length) {
            const fim = maisCedo(de('fechada'), 'fim');
            partes.push(`inscrições fechadas desde ${curta(/** @type {any} */ (fim))}`);
        }
        const comTurma = lista.filter(u => (u.turmas ?? []).some(t => t.estado === 'escolhida')).length;
        if (comTurma) partes.push(`já tens turma em ${comTurma} de ${lista.length} UCs`);
        const semTurmas = lista.filter(u => u.pagina !== false && !(u.turmas ?? []).length).length;
        if (semTurmas) partes.push(`${semTurmas} ainda sem turmas publicadas`);
        return `${regime}: ${partes.join('; ')}.`;
    });
}

/**
 * A nota curta de uma UC na lista do iA: o semestre e a fase («2.º Semestre, abrem a 01/02 às 14:00»).
 * @param {{ regime?: string, inicio?: DataHora, fim?: DataHora, semLigacao?: boolean }} uc
 * @param {Date} agora
 */
function notaDaUC(uc, agora) {
    const fase = faseDaUC(uc, agora);
    const qual = fase === 'fechada' ? 'inscrições fechadas'
        : fase === 'aberta' ? (uc.fim ? `abertas até ${curta(uc.fim)}` : 'abertas')
            : fase === 'por-abrir' ? `abrem a ${curta(/** @type {any} */ (uc.inicio))}`
                : 'datas por anunciar';
    return [uc.regime, qual, uc.semLigacao && fase !== 'fechada' ? 'sem ligação para inscrição' : ''].filter(Boolean).join(', ');
}

/**
 * R564: os tipos de turma (TP, PL, …) de uma cadeira que ainda não têm nenhum horário, e os que já têm. Um tipo em que o aluno já tem turma não falta.
 * @param {any} uc @returns {{ comHorario: string[], semHorario: string[] }}
 */
function tiposDaUC(uc) {
    const turmas = /** @type {any[]} */ (Array.isArray(uc?.turmas) ? uc.turmas : []).filter(t => t && typeof t.codigo === 'string');
    const tipos = [...new Set(turmas.map(t => tipoDaTurma(t)))];
    const temHorario = (/** @type {string} */ tipo) => turmas.some(t => tipoDaTurma(t) === tipo && (t.horario || t.eventos?.length));
    const inscrita = (/** @type {string} */ tipo) => turmas.some(t => tipoDaTurma(t) === tipo && t.estado === 'escolhida');
    return { comHorario: tipos.filter(temHorario), semHorario: tipos.filter(t => !temHorario(t) && !inscrita(t)) };
}

module.exports = { semSemanasEmComum, faseDaUC, ucsDoAlvo, resumoDaSituacao, agoraNoPortal, notaDaUC, tiposDaUC };
