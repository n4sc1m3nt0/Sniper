/**
 * @param {Record<string, any> | null | undefined} uc
 * @param {number} timeoutGlobalMs
 */
function timeoutDaUC(uc, timeoutGlobalMs) {
    const minutos = Number(uc?.timeoutEsperaMinutos);
    return Number.isFinite(minutos) && minutos > 0 ? minutos * 60 * 1000 : timeoutGlobalMs;
}

/** @param {number} tentativa */
function calcularBackoff(tentativa, { baseMs = 500, maxMs = 10000, jitterRatio = 0.25, random = Math.random } = {}) {
    const expoente = Math.max(0, Math.floor(tentativa) - 1);
    const base = Math.min(maxMs, baseMs * (2 ** expoente));
    const jitter = Math.floor(random() * base * jitterRatio);
    return Math.min(maxMs, base + jitter);
}

module.exports = { timeoutDaUC, calcularBackoff };
