'use strict';
/**
 * P5c-3a (C3.11, D270, D272): compara a config confirmada (a que o bot vai usar, `lerConfig`) com a leitura da plataforma (o retrato, `lerPlataforma`).
 * Pura: recebe os dois e devolve dados; não lê ficheiros nem abre o site.
 *
 * «Bate» quer dizer que todas as UCs e todas as turmas que a config nomeia (as escolhidas e as alternativas) ainda existem na leitura. Não compara
 * horários nem vagas: a config não os guarda. `bate: null` é «não se pode julgar» (sem config, sem leitura, ou uma UC cuja página não foi lida) e a
 * prontidão trata-o como por ver; um `false` conhecido ganha sempre a um `null`.
 *
 * @typedef {{ unidadesCurriculares?: unknown }} ConfigComUCs
 * @typedef {{ bate: boolean | null, motivos: string[] }} ResultadoDaComparacao
 */

const normalizar = (/** @type {unknown} */ nome) => String(nome ?? '').trim().toLowerCase();

/**
 * @param {ConfigComUCs | null | undefined} config
 * @param {{ ucs: { nome: string, pagina: boolean, turmas: { codigo: string }[] }[] } | null | undefined} retrato
 * @returns {ResultadoDaComparacao}
 */
function compararConfigComRetrato(config, retrato) {
    const ucsDaConfig = config && Array.isArray(config.unidadesCurriculares) ? /** @type {any[]} */ (config.unidadesCurriculares) : [];
    if (ucsDaConfig.length === 0 || !retrato || !Array.isArray(retrato.ucs)) return { bate: null, motivos: [] };
    /** @type {string[]} */
    const motivos = [];
    let porVer = false;
    for (const ucConfig of ucsDaConfig) {
        const lida = retrato.ucs.find(u => normalizar(u.nome) === normalizar(ucConfig?.nome));
        if (!lida) { motivos.push(`${ucConfig?.nome}: a UC já não aparece na plataforma`); continue; }
        if (!lida.pagina) { porVer = true; continue; }
        const codigos = new Set(lida.turmas.map(t => t.codigo));
        const nomeadas = ucConfig.perfis && typeof ucConfig.perfis === 'object' ? Object.values(ucConfig.perfis).flat() : Array.isArray(ucConfig.opcoes) ? ucConfig.opcoes : [];
        for (const codigo of nomeadas) if (!codigos.has(String(codigo))) motivos.push(`${ucConfig.nome}: a turma ${codigo} já não aparece na plataforma`);
    }
    if (motivos.length > 0) return { bate: false, motivos };
    return { bate: porVer ? null : true, motivos: [] };
}

module.exports = { compararConfigComRetrato };
