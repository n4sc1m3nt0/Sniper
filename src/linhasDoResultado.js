'use strict';
/**
 * Ronda 363: o texto das linhas do push «Resultado das inscrições». Estava escrito duas vezes em
 * `inscrever.js` (`notificar` e `notificarSemAguardar`); aqui é puro e só formata.
 */
const { escolhasDe } = require('./resultado');

const CORRIDA_MS = 10 * 60_000;

/**
 * @param {Array<{ uc: string, turma?: string | null, sucesso: boolean, simulado?: boolean, motivo?: string, turmas?: string[], depoisDaAberturaMs?: number }>} resultados
 * @param {any[]} [ucs] R557: as do config, para dizer que escolha era
 * @returns {string[]} uma linha por resultado, pela mesma ordem
 */
function linhasDoResultado(resultados, ucs = []) {
    return resultados.map(r => {
        if (!r.sucesso) return `${r.uc}: FALHOU (${r.motivo})`;
        const uc = ucs.find(u => u.nome === r.uc);
        const escolha = uc && escolhasDe(uc, r.turmas ?? String(r.turma).split(' e '));
        const quando = r.depoisDaAberturaMs === undefined ? '' : `${(r.depoisDaAberturaMs / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s depois da abertura`;
        return `${r.uc}: OK (${[r.turma, escolha, quando, r.simulado ? 'simulado' : ''].filter(Boolean).join(', ')})`;
    });
}

/** Quanto tempo depois da hora marcada, ou nada se não havia hora, se foi antes dela, ou se já passou demasiado para ainda ser a corrida. @param {number} alvoMs @param {number} agoraMs */
function depoisDaAbertura(alvoMs, agoraMs) {
    const ms = agoraMs - alvoMs;
    return Number.isFinite(ms) && ms >= 0 && ms <= CORRIDA_MS ? { depoisDaAberturaMs: Math.round(ms) } : {};
}

module.exports = { linhasDoResultado, depoisDaAbertura };
