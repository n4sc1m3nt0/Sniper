'use strict';
/**
 * R550: o relógio do computador pode ser acertado a qualquer momento, e então o desvio medido em relação ao servidor deixa de valer. Dá-se por isso
 * comparando-o com o relógio monótono, que só conta o tempo que passa e que ninguém acerta.
 * Na dúvida nunca se começa tarde: chegar cedo só faz mais leituras antes da hora H, chegar tarde perde a vaga.
 */
const { performance } = require('node:perf_hooks');

/** Entre duas olhadelas, uma diferença até aqui é deriva ou uma pausa do processo. As rondas começam 3 s antes de H, por isso cabe na folga. */
const TOLERANCIA_MS = 1000;

/** @param {{ agora?: () => number, monotono?: () => number, toleranciaMs?: number }} [opcoes] */
function criarVigiaDoSalto({ agora = () => Date.now(), monotono = () => performance.now(), toleranciaMs = TOLERANCIA_MS } = {}) {
    const marca = () => agora() - monotono();
    let base = marca();
    return {
        /** Conta a partir daqui: quem já deu pelo salto vai medir o servidor outra vez. */
        aceitar: () => { base = marca(); },
        /** Quanto o relógio saltou desde a última vez (0: não saltou). Cada salto diz-se uma só vez. */
        saltoMs() {
            const atual = marca();
            const salto = atual - base;
            base = atual;
            return Math.abs(salto) > toleranciaMs ? salto : 0;
        }
    };
}

/**
 * Um `agora()` que não segue os saltos: devolve a hora do computador como se ele não tivesse sido acertado, para o `offsetMs` de partida continuar a valer.
 * - Atrasou-se: só pode ter sido acertado; corrige-se logo.
 * - Adiantou-se: ou foi acertado, ou o computador dormiu e a hora nova é a certa. Não se corrige às cegas, que podia fazer chegar tarde.
 * Nos dois casos mede-se o servidor ao lado, sem parar ninguém, e a medida acerta o resto.
 * @param {{ offsetMs?: number, medir?: () => Promise<{ sincronizado: boolean, offsetMs: number }>, log?: (m: string) => void, agora?: () => number, monotono?: () => number }} [opcoes]
 */
function criarRelogioCorrigido({ offsetMs = 0, medir, log = () => {}, agora = () => Date.now(), monotono } = {}) {
    const vigia = criarVigiaDoSalto({ agora, monotono });
    let correcaoMs = 0;
    const ver = () => {
        const salto = vigia.saltoMs();
        if (!salto) return false;
        if (salto < 0) correcaoMs -= salto;
        log(`O relógio do computador saltou ${(salto / 1000).toFixed(1)} s: contagem corrigida${medir ? ', com nova medição do relógio do servidor' : ''}.`);
        medir?.().then(m => { if (!ver() && m.sincronizado) correcaoMs = m.offsetMs - offsetMs; }, () => { /* sem rede fica a correção feita */ });
        return true;
    };
    return { agora: () => { ver(); return agora() + correcaoMs; } };
}

module.exports = { criarVigiaDoSalto, criarRelogioCorrigido, TOLERANCIA_MS };
