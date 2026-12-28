const fs = require('node:fs');
const { adaptadorMacos, temAssercaoDeSono } = require('./hostMacos');

/**
 * S2 (C3.9): a parte comum da guarda do computador (rede, disco, avaliação). O que depende do sistema, a corrente e
 * o sono, vive num adaptador por sistema: `{ nomeSistema, nomeSono, textoSonoOk, textoSonoFalha, inspecionar }`.
 * Só o macOS está implementado (`src/hostMacos.js`); um sistema sem adaptador recusa, sem correr comando nenhum.
 * @typedef {{ nomeSistema: string, nomeSono: string, textoSonoOk: string, textoSonoFalha: string, inspecionar: (opcoes: { executar?: Function, pidPai?: number, pidProprio?: number }) => { corrente: boolean, sono: boolean } }} AdaptadorHost
 */

/** @type {Record<string, AdaptadorHost>} */
const ADAPTADORES = { darwin: adaptadorMacos };

/**
 * @param {string} plataforma o valor de `process.platform`
 * @param {Record<string, AdaptadorHost>} [adaptadores]
 * @returns {AdaptadorHost | undefined}
 */
function adaptadorPara(plataforma, adaptadores = ADAPTADORES) {
    return Object.prototype.hasOwnProperty.call(adaptadores, plataforma) ? adaptadores[plataforma] : undefined;
}

/**
 * `caffeinate` é o nome antigo de `sono` (o macOS foi o primeiro sistema); os dois valem.
 * @param {{ plataforma: string, corrente: boolean, rede: boolean | undefined, discoMb: number, sono?: boolean, caffeinate?: boolean, minimoDiscoMb?: number, adaptadores?: Record<string, AdaptadorHost> }} dados
 */
function avaliarHost({ plataforma, corrente, rede, discoMb, sono, caffeinate, minimoDiscoMb = 250, adaptadores = ADAPTADORES }) {
    /** @type {{ nome: string, ok: boolean, detalhe: string }[]} */
    const verificacoes = [];
    const adicionar = (/** @type {string} */ nome, /** @type {unknown} */ ok, /** @type {string} */ detalhe) => verificacoes.push({ nome, ok: Boolean(ok), detalhe });
    const adaptador = adaptadorPara(plataforma, adaptadores);
    const suportados = Object.values(adaptadores).map(a => a.nomeSistema).join(', ');
    adicionar('Sistema', adaptador, adaptador ? 'plataforma suportada' : `este sistema (${plataforma}) ainda não é suportado pelo agendador; suportados: ${suportados}`);
    adicionar('Corrente', corrente, corrente ? 'ligado à corrente' : 'liga o computador à corrente');
    adicionar('Rede', rede, rede ? 'relógio do servidor acessível' : 'não foi possível contactar o servidor');
    adicionar('Disco', Number(discoMb) >= minimoDiscoMb, `${Math.floor(Number(discoMb) || 0)} MB livres; mínimo ${minimoDiscoMb} MB`);
    const sonoSeguro = sono ?? caffeinate;
    adicionar(
        adaptador ? adaptador.nomeSono : 'Sono',
        sonoSeguro,
        adaptador ? (sonoSeguro ? adaptador.textoSonoOk : adaptador.textoSonoFalha) : 'sem prova de que o computador fica acordado'
    );
    return { ok: verificacoes.every(v => v.ok), verificacoes };
}

/**
 * @param {{ redeOk?: boolean, executar?: Function, statfs?: Function, plataforma?: string, diretorio?: string, pidPai?: number, pidProprio?: number, adaptadores?: Record<string, AdaptadorHost> }} [opcoes]
 */
function inspecionarHost({ redeOk, executar, statfs = fs.statfsSync, plataforma = process.platform,
    diretorio = process.cwd(), pidPai = process.ppid, pidProprio = process.pid, adaptadores = ADAPTADORES } = {}) {
    let discoMb = 0;
    try {
        const espaco = statfs(diretorio);
        discoMb = espaco.bavail * espaco.bsize / 1024 / 1024;
    } catch (_) { /* falha fechada */ }
    const adaptador = adaptadorPara(plataforma, adaptadores);
    // Sem adaptador, não se corre nada: não se pergunta `pmset` a um Linux.
    const { corrente, sono } = adaptador ? adaptador.inspecionar({ executar, pidPai, pidProprio }) : { corrente: false, sono: false };
    return avaliarHost({ plataforma, corrente, rede: redeOk, discoMb, sono, adaptadores });
}

/**
 * @param {number} paredeInicio
 * @param {number} paredeFim
 * @param {number} monotonoInicio
 * @param {number} monotonoFim
 * @param {number} [toleranciaMs]
 */
function saltoRelogioExcede(paredeInicio, paredeFim, monotonoInicio, monotonoFim, toleranciaMs = 5000) {
    return Math.abs((paredeFim - paredeInicio) - (monotonoFim - monotonoInicio)) > toleranciaMs;
}

module.exports = { avaliarHost, inspecionarHost, saltoRelogioExcede, temAssercaoDeSono, adaptadorPara, ADAPTADORES };
