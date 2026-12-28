// A2 (ronda 73, D70): à partida, se faltar uma condição (corrente, rede, relógio do servidor...),
// o agendador NÃO sai em silêncio: repete a verificação de minuto a minuto até ao prazo (T-60),
// avisa por push UMA vez na 1.ª falha e só desiste no prazo (D72: e ao desistir avisa uma 2.ª vez, com o que faltava). Antes, o `return` à partida
// terminava o processo com código 0 (o launchd não o relança), sem aviso, possivelmente semanas antes do dia D.
// O agendar.js só liga isto; aqui não há rede, nem relógio, nem sono a sério (tudo entra por parâmetro).

const UM_MINUTO_MS = 60_000;

/** @typedef {{ sincronizado: boolean, offsetMs: number, motivo?: string, incertezaMs?: number }} Sincronizacao */
/** @typedef {{ ok: boolean, verificacoes: { nome: string, ok: boolean, detalhe: string }[] }} EstadoHost */

/**
 * O que está a faltar, em frases curtas. A «Rede» do host não se conta duas vezes quando já se diz
 * que o relógio do servidor está indisponível (é a mesma falta).
 * @param {Sincronizacao} sincronizacao
 * @param {EstadoHost} host
 * @returns {string[]}
 */
function faltasDe(sincronizacao, host) {
    /** @type {string[]} */
    const faltas = [];
    if (!sincronizacao.sincronizado) faltas.push(`Relógio do servidor: ${sincronizacao.motivo || 'indisponível'}`);
    for (const v of host.verificacoes) {
        if (v.ok) continue;
        if (v.nome === 'Rede' && !sincronizacao.sincronizado) continue;
        faltas.push(`${v.nome}: ${v.detalhe}`);
    }
    return faltas;
}

/**
 * @param {{
 *   sincronizar: () => Promise<Sincronizacao>,
 *   inspecionar: (opcoes: { redeOk: boolean }) => EstadoHost,
 *   prazoMs: number,
 *   agora?: () => number,
 *   dormir?: (ms: number) => Promise<void>,
 *   avisar?: (faltas: string[], prazoMs: number) => Promise<boolean | void>,
 *   avisarDesistencia?: (faltas: string[]) => Promise<boolean | void>,
 *   log?: (linha: string) => void,
 *   intervaloMs?: number
 * }} o
 * @returns {Promise<{ ok: boolean, sincronizacao: Sincronizacao, host: EstadoHost, faltas: string[] }>}
 *   `ok: false` só quando chega o prazo (ou já tinha passado à partida) e ainda falta algo.
 */
async function esperarCondicoesDeArranque({
    sincronizar, inspecionar, prazoMs,
    agora = Date.now,
    dormir = ms => new Promise(resolve => setTimeout(resolve, ms)),
    avisar = async () => false,
    avisarDesistencia = async () => false,
    log = () => {},
    intervaloMs = UM_MINUTO_MS
}) {
    let jaAvisou = false;
    let ultimaFalta = '';
    for (;;) {
        const sincronizacao = await sincronizar();
        const host = inspecionar({ redeOk: sincronizacao.sincronizado });
        const faltas = faltasDe(sincronizacao, host);
        if (sincronizacao.sincronizado && host.ok) {
            if (jaAvisou) log('Condições de arranque repostas; o agendador segue.');
            return { ok: true, sincronizacao, host, faltas: [] };
        }
        if (agora() >= prazoMs) {
            // D72 (ronda 75): desistir também avisa (uma vez), para o NO-GO não ficar só no registo.
            try { await avisarDesistencia(faltas); } catch (err) { log(`Fim da espera, e o aviso por push falhou: ${/** @type {Error} */ (err).message}`); }
            return { ok: false, sincronizacao, host, faltas };
        }

        const resumo = faltas.join('; ');
        if (resumo !== ultimaFalta) {
            ultimaFalta = resumo;
            log(`Falta para arrancar: ${resumo}. A repetir a verificação a cada minuto até ${new Date(prazoMs).toISOString()} (T-60).`);
        }
        if (!jaAvisou) {
            jaAvisou = true;
            try { await avisar(faltas, prazoMs); } catch (err) { log(`Não foi possível avisar por push: ${/** @type {Error} */ (err).message}`); }
        }
        await dormir(Math.max(0, Math.min(intervaloMs, prazoMs - agora())));
    }
}

module.exports = { esperarCondicoesDeArranque, faltasDe };
