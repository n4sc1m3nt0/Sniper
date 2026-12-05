'use strict';
/**
 * I2b (C3.10): o modelo único da plataforma, sem browser: a lista (UCs e datas), a página de cada UC (turmas, vagas, estado) e o feed de
 * horários dessa página, juntos num só objeto. Puro: recebe o HTML e o JSON que o browser (I2c) lerá, e devolve dados.
 *
 * O que o modelo nunca leva: docentes, nomes de alunos, `args` das ligações. Só o que o iA precisa para propor turmas.
 *
 * Um evento do feed só entra numa turma que a tabela da própria página liste (mesmo id e mesmo código de turma): nas fixtures reais, os
 * feeds das UCs 09 e 10 trazem os mesmos ids e horários da 08 com outro nome, e as suas páginas não têm turmas; quem confiasse nesses feeds
 * inventava horários. Os eventos que não casam ficam contados num aviso e não entram.
 */
const { lerDatasDaLista, analisarDatas, textoDe } = require('./datasLista');
const { lerTurmasDaPagina } = require('./turmasDaPagina');
const { interpretarEvento, resumoSlots } = require('./horarios');

/**
 * @typedef {{ inicio: number, fim: number, inicioStr: string, fimStr: string, titulo: string }} EventoDoRetrato
 * @typedef {import('./turmasDaPagina').TurmaDaPagina & { horario: string | null, eventos: EventoDoRetrato[] }} TurmaDoRetrato
 * @typedef {{ codigo: string, nome: string, regime: string, inicio: import('./datasLista').DataHora | null, fim: import('./datasLista').DataHora | null, pagina: boolean, turmas: TurmaDoRetrato[] }} UCDoRetrato
 * @typedef {{ uc: string, campo: string, motivo: string, turma?: string, n?: number }} AvisoDoRetrato
 */

/** O cabeçalho «Nome - código» (8 dígitos) da página de uma UC. */
function cabecalhoDaPagina(/** @type {string} */ html) {
    for (const [, interior] of html.matchAll(/<td\b[^>]*class="subtitle"[^>]*>([\s\S]*?)<\/td>/gi)) {
        const m = /^(.+?)\s+-\s+(\d{8})$/.exec(textoDe(interior));
        if (m) return { nome: m[1], codigo: m[2] };
    }
    return null;
}

/** O código da UC de um evento do feed: «Nome (01000010)». */
const codigoDoEvento = (/** @type {any} */ e) => (e && typeof e.description === 'string' ? /\((\d{8})\)\s*$/.exec(e.description.trim())?.[1] ?? null : null);

/**
 * @param {unknown} entrada `{ listaHtml: string, paginas: { html: string, feed: unknown }[] }`
 * @returns {{ ucs: UCDoRetrato[], datas: ReturnType<typeof analisarDatas>, avisos: AvisoDoRetrato[] }}
 */
function montarRetrato(entrada) {
    const { listaHtml, paginas } = /** @type {any} */ (entrada && typeof entrada === 'object' ? entrada : {});
    const lista = lerDatasDaLista(listaHtml);
    /** @type {AvisoDoRetrato[]} */
    const avisos = lista.avisos.map(a => ({ uc: a.codigo, campo: a.campo, motivo: a.motivo }));
    /** @type {Map<string, { turmas: TurmaDoRetrato[] }>} */
    const porCodigo = new Map();
    for (const pagina of Array.isArray(paginas) ? paginas : []) {
        const html = pagina && typeof pagina.html === 'string' ? pagina.html : '';
        const cab = cabecalhoDaPagina(html);
        if (!cab) { avisos.push({ uc: '', campo: 'pagina', motivo: 'pagina-sem-codigo' }); continue; }
        if (!lista.ucs.some(u => u.codigo === cab.codigo)) { avisos.push({ uc: cab.codigo, campo: 'pagina', motivo: 'uc-fora-da-lista' }); continue; }
        if (porCodigo.has(cab.codigo)) { avisos.push({ uc: cab.codigo, campo: 'pagina', motivo: 'pagina-repetida' }); continue; }
        const lidas = lerTurmasDaPagina(html);
        for (const a of lidas.avisos) avisos.push({ uc: cab.codigo, ...a });
        const eventos = (Array.isArray(pagina.feed) ? pagina.feed : []).filter(e => codigoDoEvento(e) === cab.codigo).map(interpretarEvento);
        /** @type {Map<string, ReturnType<typeof interpretarEvento>[]>} */
        const poId = new Map();
        let soltos = 0;
        for (const ev of eventos) {
            const turma = lidas.turmas.find(t => t.id !== null && t.id === ev.id && t.codigo === ev.turma);
            if (!turma || !Number.isFinite(ev.inicio) || !Number.isFinite(ev.fim)) { soltos++; continue; }
            poId.set(ev.id, [...(poId.get(ev.id) ?? []), ev]);
        }
        if (soltos) avisos.push({ uc: cab.codigo, campo: 'feed', motivo: lidas.turmas.length ? 'evento-sem-turma' : 'feed-sem-turma', n: soltos });
        // I3: os eventos (só tempo e título da aula, sem docentes) ficam na turma para o planeador.
        const eventosDe = (/** @type {import('./turmasDaPagina').TurmaDaPagina} */ t) => (t.id ? poId.get(t.id) ?? [] : []);
        porCodigo.set(cab.codigo, {
            turmas: lidas.turmas.map(t => ({
                ...t,
                horario: eventosDe(t).length ? resumoSlots(eventosDe(t)) : null,
                eventos: eventosDe(t).map(e => ({ inicio: e.inicio, fim: e.fim, inicioStr: e.inicioStr, fimStr: e.fimStr, titulo: e.titulo }))
            }))
        });
    }
    const ucs = lista.ucs.map(u => ({ codigo: u.codigo, nome: u.nome, regime: u.regime, inicio: u.inicio, fim: u.fim, pagina: porCodigo.has(u.codigo), turmas: porCodigo.get(u.codigo)?.turmas ?? [] }));
    return { ucs, datas: analisarDatas(lista.ucs), avisos };
}

module.exports = { montarRetrato };
