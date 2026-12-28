'use strict';
const { resumoSlots } = require('./horarios');

/**
 * I6a (C3.10): a diferença entre duas leituras da plataforma (dois retratos de `src/retrato.js`), pura e sem browser nem ficheiros.
 * Diz o que mudou (datas, UCs, turmas, vagas, estado, horário). Não decide o que é um alerta: isso é a I6b, que cruza isto com as escolhas
 * confirmadas. A diferença só leva códigos de UC e de turma, números, estados, horários e datas: nunca nomes (nem de UCs, nem de pessoas).
 *
 * Falha fechado: «não li» nunca vira «desapareceu». Se a página de uma UC não foi lida numa das leituras, as turmas dessa UC não se comparam
 * (aviso `pagina-nao-lida`); vagas ilegíveis e horários que só um dos lados tem também ficam em avisos, sem afirmar nada.
 */

/**
 * @typedef {import('./retrato').UCDoRetrato} UCDoRetrato
 * @typedef {{ ucs: UCDoRetrato[] }} RetratoLido
 * @typedef {{ tipo: 'uc-nova' | 'uc-removida', uc: string }
 *   | { tipo: 'data', uc: string, campo: 'inicio' | 'fim', de: import('./datasLista').DataHora | null, para: import('./datasLista').DataHora | null }
 *   | { tipo: 'turma-nova' | 'turma-removida', uc: string, turma: string }
 *   | { tipo: 'vagas', uc: string, turma: string, de: number, para: number, sentido: 'abriu' | 'fechou' | 'mudou' }
 *   | { tipo: 'estado' | 'horario', uc: string, turma: string, de: string, para: string }} Alteracao
 * @typedef {{ uc: string, turma?: string, motivo: 'retrato-invalido' | 'pagina-nao-lida' | 'vagas-ilegivel' | 'horario-sem-par' | 'turma-repetida' }} AvisoDaDiferenca
 */

/** Estados cuja mudança importa por si (os outros dois, livre e sem-vagas, já são a mudança de vagas). */
const ESTADOS_QUE_CONTAM = new Set(['escolhida', 'sem-coluna']);

/**
 * R566 (D498): as horas da semana mudaram? O resumo («seg 9:00–11:00») muda também quando uma leitura apanha mais semanas do que a outra, por isso
 * só contam as semanas que as duas leram. Sem aulas em comum, vale o resumo.
 * @param {import('./retrato').TurmaDoRetrato} antes @param {import('./retrato').TurmaDoRetrato} agora
 */
function mudouDeHoras(antes, agora) {
    if (antes.horario === agora.horario) return false;
    const [a, b] = [antes.eventos ?? [], agora.eventos ?? []];
    if (!a.length || !b.length) return true;
    const de = Math.max(...[a, b].map(l => Math.min(...l.map(e => e.inicio))));
    const ate = Math.min(...[a, b].map(l => Math.max(...l.map(e => e.fim))));
    const [ra, rb] = [a, b].map(l => resumoSlots(l.filter(e => e.inicio >= de && e.fim <= ate)));
    return (!ra && !rb) || ra !== rb;
}

/** @param {unknown} r @returns {r is RetratoLido} */
const retratoValido = r => Boolean(r) && typeof r === 'object' && Array.isArray(/** @type {any} */ (r).ucs);

/** @param {import('./datasLista').DataHora | null | undefined} a @param {import('./datasLista').DataHora | null | undefined} b */
const mesmaData = (a, b) => (a ? a.dia : null) === (b ? b.dia : null) && (a ? a.hora : null) === (b ? b.hora : null);

/**
 * As turmas de uma UC por código, a primeira de cada; um código repetido fica de fora e avisa (não se escolhe uma à sorte).
 * @param {UCDoRetrato} uc @param {AvisoDaDiferenca[]} avisos
 */
function turmasPorCodigo(uc, avisos) {
    /** @type {Map<string, import('./retrato').TurmaDoRetrato>} */
    const mapa = new Map();
    const repetidas = new Set();
    for (const t of Array.isArray(uc.turmas) ? uc.turmas : []) {
        if (mapa.has(t.codigo)) { repetidas.add(t.codigo); continue; }
        mapa.set(t.codigo, t);
    }
    for (const codigo of repetidas) { mapa.delete(codigo); avisos.push({ uc: uc.codigo, turma: codigo, motivo: 'turma-repetida' }); }
    return mapa;
}

/**
 * @param {unknown} anterior a leitura de antes, ou `null`/`undefined` se ainda não há nenhuma
 * @param {unknown} atual a leitura de agora
 * @returns {{ primeira: boolean, alteracoes: Alteracao[], avisos: AvisoDaDiferenca[] }}
 */
function compararRetratos(anterior, atual) {
    /** @type {Alteracao[]} */ const alteracoes = [];
    /** @type {AvisoDaDiferenca[]} */ const avisos = [];
    const semAnterior = anterior === null || anterior === undefined;
    if (!retratoValido(atual) || (!semAnterior && !retratoValido(anterior))) return { primeira: false, alteracoes, avisos: [{ uc: '', motivo: 'retrato-invalido' }] };
    if (semAnterior) return { primeira: true, alteracoes, avisos };
    const antes = /** @type {RetratoLido} */ (anterior);
    const ucsAntes = new Map(antes.ucs.map(u => [u.codigo, u]));
    const ucsAgora = new Set(atual.ucs.map(u => u.codigo));
    for (const uc of atual.ucs) {
        const velha = ucsAntes.get(uc.codigo);
        if (!velha) { alteracoes.push({ tipo: 'uc-nova', uc: uc.codigo }); continue; }
        for (const campo of /** @type {const} */ (['inicio', 'fim'])) {
            if (!mesmaData(velha[campo], uc[campo])) alteracoes.push({ tipo: 'data', uc: uc.codigo, campo, de: velha[campo] ?? null, para: uc[campo] ?? null });
        }
        if (velha.pagina !== true || uc.pagina !== true) { avisos.push({ uc: uc.codigo, motivo: 'pagina-nao-lida' }); continue; }
        const turmasAntes = turmasPorCodigo(velha, avisos);
        const turmasAgora = turmasPorCodigo(uc, avisos);
        for (const [codigo, t] of turmasAgora) {
            const v = turmasAntes.get(codigo);
            if (!v) { alteracoes.push({ tipo: 'turma-nova', uc: uc.codigo, turma: codigo }); continue; }
            if (v.vagas !== t.vagas) {
                if (Number.isInteger(v.vagas) && Number.isInteger(t.vagas)) {
                    const de = /** @type {number} */ (v.vagas);
                    const para = /** @type {number} */ (t.vagas);
                    alteracoes.push({ tipo: 'vagas', uc: uc.codigo, turma: codigo, de, para, sentido: de === 0 ? 'abriu' : para === 0 ? 'fechou' : 'mudou' });
                } else avisos.push({ uc: uc.codigo, turma: codigo, motivo: 'vagas-ilegivel' });
            }
            if (v.estado !== t.estado && (ESTADOS_QUE_CONTAM.has(v.estado) || ESTADOS_QUE_CONTAM.has(t.estado))) {
                alteracoes.push({ tipo: 'estado', uc: uc.codigo, turma: codigo, de: v.estado, para: t.estado });
            }
            if (v.horario && t.horario) {
                if (mudouDeHoras(v, t)) alteracoes.push({ tipo: 'horario', uc: uc.codigo, turma: codigo, de: v.horario, para: t.horario });
            } else if (Boolean(v.horario) !== Boolean(t.horario)) avisos.push({ uc: uc.codigo, turma: codigo, motivo: 'horario-sem-par' });
        }
        for (const codigo of turmasAntes.keys()) if (!turmasAgora.has(codigo)) alteracoes.push({ tipo: 'turma-removida', uc: uc.codigo, turma: codigo });
    }
    for (const uc of antes.ucs) if (!ucsAgora.has(uc.codigo)) alteracoes.push({ tipo: 'uc-removida', uc: uc.codigo });
    return { primeira: false, alteracoes, avisos };
}

module.exports = { compararRetratos };
