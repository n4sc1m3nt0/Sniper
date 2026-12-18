'use strict';
/**
 * I5a-2b (D207, R241): um ciclo por abertura. As UCs agrupam-se pelo instante de abertura (`momentosPorUC`: o dia e a hora da UC mandam, o par global completa) e o agendador
 * corre um ciclo por grupo, por ordem: espera, pontos de controlo, aquecimento e `inscrever` só com as UCs do grupo (`INFORESTUDANTE_UCS`). Sem datas por UC há um só
 * ciclo, com o alvo do par global e sem lista de UCs: o comportamento de sempre. Este ficheiro é só o que é puro (plano, ambiente, orquestração): sem relógio, browser nem processos.
 */
const { momentosPorUC } = require('./config');
const { VARIAVEL_DAS_UCS } = require('./selecaoDeUCs');

const FORMATO_DO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_DA_HORA = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

/**
 * O instante local de um dia e uma hora, com as mesmas recusas de sempre (formato, data de calendário, hora local que existe).
 * @param {unknown} diaExecucao @param {unknown} horaExecucao
 * @returns {Date}
 */
function alvoDe(diaExecucao, horaExecucao) {
    if (typeof diaExecucao !== 'string' || typeof horaExecucao !== 'string') {
        throw new Error('config.json tem de definir diaExecucao e horaExecucao para usar o agendador.');
    }
    if (!FORMATO_DO_DIA.test(diaExecucao)) throw new Error('diaExecucao inválido; usa o formato AAAA-MM-DD.');
    if (!FORMATO_DA_HORA.test(horaExecucao)) throw new Error('horaExecucao inválida; usa o formato HH:MM ou HH:MM:SS.');
    const alvo = new Date(`${diaExecucao}T${horaExecucao}`);
    const dataUTC = new Date(`${diaExecucao}T00:00:00.000Z`);
    if (Number.isNaN(alvo.getTime()) || Number.isNaN(dataUTC.getTime()) || dataUTC.toISOString().slice(0, 10) !== diaExecucao) {
        throw new Error('diaExecucao não é uma data de calendário válida.');
    }
    const [ano, mes, dia] = diaExecucao.split('-').map(Number);
    const [hora, minuto, segundo = 0] = horaExecucao.split(':').map(Number);
    if (alvo.getFullYear() !== ano || alvo.getMonth() + 1 !== mes || alvo.getDate() !== dia ||
        alvo.getHours() !== hora || alvo.getMinutes() !== minuto || alvo.getSeconds() !== segundo) {
        throw new Error('diaExecucao/horaExecucao não correspondem a uma hora local válida.');
    }
    return alvo;
}

/**
 * @typedef {{ alvo: Date, ucs: string[] | null }} Ciclo `ucs`: os nomes das UCs do ciclo, pela ordem do config; `null` = todas (sem datas por UC)
 * @param {any} config
 * @returns {Ciclo[]} por ordem crescente de instante; nunca vazio
 */
function planearCiclos(config) {
    const momentos = momentosPorUC(config);
    if (!momentos.some(m => m.propria)) return [{ alvo: alvoDe(config?.diaExecucao, config?.horaExecucao), ucs: null }];
    /** @type {Map<number, { alvo: Date, ucs: string[] }>} */
    const grupos = new Map();
    for (const m of momentos) {
        if (m.dia === null || m.hora === null) throw new Error(`A UC «${m.nome}» não tem diaExecucao e horaExecucao (nem próprios nem no par global).`);
        let alvo;
        try { alvo = alvoDe(m.dia, m.hora); } catch (erro) { throw new Error(`UC «${m.nome}»: ${/** @type {Error} */ (erro).message}`); }
        /** @type {{ alvo: Date, ucs: string[] }} */
        const grupo = grupos.get(alvo.getTime()) ?? { alvo, ucs: [] };
        grupo.ucs.push(m.nome);
        grupos.set(alvo.getTime(), grupo);
    }
    return [...grupos.values()].sort((a, b) => a.alvo.getTime() - b.alvo.getTime());
}

/**
 * O ambiente do processo do `inscrever` de um ciclo. Só leva a lista de UCs quando o ciclo a tem; os nomes viajam em JSON.
 * @param {{ alvo: Date, ucs: string[] | null, offsetServidorMs: number, keepAliveSegundos?: number | string, incertezaMs?: number }} pedido
 * @returns {Record<string, string>}
 */
function envDoCiclo({ alvo, ucs, offsetServidorMs, keepAliveSegundos, incertezaMs }) {
    return {
        INFORESTUDANTE_ALVO_EPOCH_MS: String(alvo.getTime()),
        INFORESTUDANTE_OFFSET_SERVIDOR_MS: String(offsetServidorMs),
        INFORESTUDANTE_KEEPALIVE_SEGUNDOS: String(keepAliveSegundos || 30),
        ...(Number.isFinite(incertezaMs) ? { INFORESTUDANTE_INCERTEZA_MS: String(incertezaMs) } : {}), // R526 (item 9): a janela antes de H cresce com ela
        ...(ucs ? { [VARIAVEL_DAS_UCS]: JSON.stringify(ucs) } : {})
    };
}

/**
 * Corre os ciclos por ordem, um de cada vez. Um ciclo que falha (ou lança) não impede os seguintes, mas o conjunto não é ok. Com vários ciclos, um que já passou
 * além da janela (`janelaMs` depois do alvo) salta-se, diz-se no registo e conta como não feito; com um só ciclo nunca se salta (o comportamento de sempre).
 * @param {{ ciclos: Ciclo[], executar: (ciclo: Ciclo, indice: number, total: number) => Promise<boolean>, agora?: () => number, janelaMs: number, log: (texto: string) => void }} pedido
 * @returns {Promise<{ ok: boolean, estados: ('feito' | 'falhou' | 'passou')[] }>}
 */
async function executarCiclos({ ciclos, executar, agora = Date.now, janelaMs, log }) {
    /** @type {('feito' | 'falhou' | 'passou')[]} */
    const estados = [];
    for (const [i, ciclo] of ciclos.entries()) {
        const nomes = ciclo.ucs ? ciclo.ucs.join(', ') : 'todas as UCs';
        if (ciclos.length > 1 && agora() > ciclo.alvo.getTime() + janelaMs) {
            log(`Ciclo ${i + 1}/${ciclos.length} (${nomes}): a abertura ${ciclo.alvo.toISOString()} já passou além da janela; não o corro.`);
            estados.push('passou');
            continue;
        }
        let ok = false;
        try { ok = await executar(ciclo, i, ciclos.length); } catch (erro) { log(`Ciclo ${i + 1}/${ciclos.length} (${nomes}) rebentou: ${/** @type {Error} */ (erro).message}`); }
        estados.push(ok ? 'feito' : 'falhou');
    }
    return { ok: estados.every(e => e === 'feito'), estados };
}

module.exports = { alvoDe, planearCiclos, envDoCiclo, executarCiclos };
