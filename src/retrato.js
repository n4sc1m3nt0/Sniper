'use strict';
/**
 * I2b (C3.10): o modelo único da plataforma, sem browser: a lista (UCs e datas), a página de cada UC (turmas, vagas, estado) e o feed de
 * horários dessa página, juntos num só objeto. Puro: recebe o HTML e o JSON que o browser (I2c) lerá, e devolve dados.
 *
 * O que o modelo nunca leva: nomes de alunos, `args` das ligações. Só o que o iA precisa para propor turmas.
 * P2e-2a (D298, D299): leva os docentes de cada turma (lidos do feed), dados de terceiros que ficam só no retrato local (`retratos/`, fora das entregas):
 * a proposta, a diferença de retratos, os alertas e os relatórios não os mostram.
 *
 * Um evento do feed só entra numa turma que a tabela da própria página liste (mesmo id e mesmo código de turma): nas fixtures reais, os
 * feeds das UCs 09 e 10 trazem os mesmos ids e horários da 08 com outro nome, e as suas páginas não têm turmas; quem confiasse nesses feeds
 * inventava horários. Os eventos que não casam ficam contados num aviso e não entram.
 */
const { lerDatasDaLista, analisarDatas, textoDe, CODIGO_DE_CADEIRA } = require('./datasLista');
const { lerTurmasDaPagina, horariosPorPublicar } = require('./turmasDaPagina');
const { interpretarEvento, docentesDoEvento, resumoSlots } = require('./horarios');

/**
 * @typedef {{ inicio: number, fim: number, inicioStr: string, fimStr: string, titulo: string }} EventoDoRetrato
 * @typedef {import('./turmasDaPagina').TurmaDaPagina & { horario: string | null, eventos: EventoDoRetrato[], docentes: string[] }} TurmaDoRetrato
 * @typedef {{ codigo: string, nome: string, regime: string, inicio: import('./datasLista').DataHora | null, fim: import('./datasLista').DataHora | null, pagina: boolean, turmas: TurmaDoRetrato[], temTurma?: boolean, porPublicar?: boolean, semLigacao?: boolean }} UCDoRetrato `porPublicar`: só numa página lida sem turmas (R562); `false` é uma página que não se reconheceu
 * @typedef {{ uc: string, campo: string, motivo: string, turma?: string, n?: number }} AvisoDoRetrato
 */

/** O cabeçalho «Nome - código» da página de uma UC. */
function cabecalhoDaPagina(/** @type {string} */ html) {
    for (const [, interior] of html.matchAll(/<td\b[^>]*class="subtitle"[^>]*>([\s\S]*?)<\/td>/gi)) {
        const m = /^(.+)\s+-\s+(\S+)$/.exec(textoDe(interior)); // o último « - »: o nome também pode ter um
        if (m && CODIGO_DE_CADEIRA.test(m[2])) return { nome: m[1], codigo: m[2] };
    }
    return null;
}

/** O código da UC de um evento do feed: «Nome (01000010)». */
const codigoDoEvento = (/** @type {any} */ e) => (e && typeof e.description === 'string' ? /\(([^()\s]+)\)\s*$/.exec(e.description.trim())?.[1] ?? null : null);

/**
 * @param {unknown} entrada `{ listaHtml: string, paginas: { html: string, feed: unknown }[] }`
 * @returns {{ ucs: UCDoRetrato[], datas: ReturnType<typeof analisarDatas>, avisos: AvisoDoRetrato[] }}
 */
function montarRetrato(entrada) {
    const { listaHtml, paginas } = /** @type {any} */ (entrada && typeof entrada === 'object' ? entrada : {});
    const lista = lerDatasDaLista(listaHtml);
    /** @type {AvisoDoRetrato[]} */
    const avisos = lista.avisos.map(a => ({ uc: a.codigo, campo: a.campo, motivo: a.motivo }));
    /** @type {Map<string, { turmas: TurmaDoRetrato[], porPublicar?: boolean }>} */
    const porCodigo = new Map();
    for (const pagina of Array.isArray(paginas) ? paginas : []) {
        const html = pagina && typeof pagina.html === 'string' ? pagina.html : '';
        const cab = cabecalhoDaPagina(html);
        if (!cab) { avisos.push({ uc: '', campo: 'pagina', motivo: 'pagina-sem-codigo' }); continue; }
        if (!lista.ucs.some(u => u.codigo === cab.codigo)) { avisos.push({ uc: cab.codigo, campo: 'pagina', motivo: 'uc-fora-da-lista' }); continue; }
        if (porCodigo.has(cab.codigo)) { avisos.push({ uc: cab.codigo, campo: 'pagina', motivo: 'pagina-repetida' }); continue; }
        const lidas = lerTurmasDaPagina(html);
        for (const a of lidas.avisos) avisos.push({ uc: cab.codigo, ...a });
        const brutos = (Array.isArray(pagina.feed) ? pagina.feed : []).filter((/** @type {any} */ e) => codigoDoEvento(e) === cab.codigo);
        const eventos = brutos.map(interpretarEvento);
        const docentesDe = brutos.map(docentesDoEvento); // alinhado com `eventos`
        /** @type {Map<string, ReturnType<typeof interpretarEvento>[]>} */
        const poId = new Map();
        /** @type {Map<string, Set<string>>} */
        const docentesPorId = new Map();
        let soltos = 0;
        for (const [i, ev] of eventos.entries()) {
            const turma = lidas.turmas.find(t => t.id !== null && t.id === ev.id && t.codigo === ev.turma);
            if (!turma || !Number.isFinite(ev.inicio) || !Number.isFinite(ev.fim)) { soltos++; continue; }
            poId.set(ev.id, [...(poId.get(ev.id) ?? []), ev]);
            docentesPorId.set(ev.id, new Set([...(docentesPorId.get(ev.id) ?? []), ...docentesDe[i]]));
        }
        if (soltos) avisos.push({ uc: cab.codigo, campo: 'feed', motivo: lidas.turmas.length ? 'evento-sem-turma' : 'feed-sem-turma', n: soltos });
        // I3: os eventos (só tempo e título da aula; os docentes vão à parte, na turma) ficam na turma para o planeador.
        const eventosDe = (/** @type {import('./turmasDaPagina').TurmaDaPagina} */ t) => (t.id ? poId.get(t.id) ?? [] : []);
        porCodigo.set(cab.codigo, {
            ...(lidas.turmas.length ? {} : { porPublicar: horariosPorPublicar(html) }),
            turmas: lidas.turmas.map(t => ({
                ...t,
                horario: eventosDe(t).length ? resumoSlots(eventosDe(t)) : null,
                docentes: t.id ? [...(docentesPorId.get(t.id) ?? [])].sort((a, b) => a.localeCompare(b)) : [],
                eventos: eventosDe(t).map(e => ({ inicio: e.inicio, fim: e.fim, inicioStr: e.inicioStr, fimStr: e.fimStr, titulo: e.titulo }))
            }))
        });
    }
    const ucs = lista.ucs.map(u => ({ codigo: u.codigo, nome: u.nome, regime: u.regime, inicio: u.inicio, fim: u.fim, ...(u.semLigacao ? { semLigacao: true } : {}), ...(u.temTurma ? { temTurma: true } : {}), pagina: porCodigo.has(u.codigo), turmas: [], ...porCodigo.get(u.codigo) }));
    return { ucs, datas: analisarDatas(lista.ucs), avisos };
}

module.exports = { cabecalhoDaPagina, montarRetrato };
