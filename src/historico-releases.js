'use strict';
/**
 * R516 (D426): o histórico das releases, para a página Releases do site se escrever sozinha. Puro: só lê o texto que lhe dão.
 *
 * - `releases.json` (na raiz do R2, público): as releases do lançador, a mais recente primeiro. `onde` diz de onde se instala: `raiz`
 *   (o comando público da página Instalar) ou `beta` (só beta testers). Se é stable ou beta di-lo a versão (`X.Y.Z` ou `X.Y.Z-beta.N`).
 *   Cada uma leva as rondas do CHANGELOG desde a release anterior: os títulos vão para o cartão, o texto inteiro para as notas
 *   (`notas/sniper-v<versão>.md`).
 * - `nightly/releases.json`: as últimas 14 nightlies, com os commits de cada uma. Escreve-o o CI, pelo Worker.
 */
const { versaoValida, compararVersoes } = require('./releases.js');

const TITULO = /^## Round (\d+) — (.+) \(v([^)\s]+)\)[ \t]*$/;
const SHA256 = /^[0-9a-f]{64}$/;
const DATA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z$/;
const NIGHTLY = /^\d+\.\d+\.\d+-beta\.\d+\.nightly\.\d{12}$/;
const MAX_NIGHTLIES = 14;

/** @typedef {{ ronda: number, titulo: string, versao: string, texto: string }} Ronda */
/** @typedef {{ versao: string, onde: string, data: string, sha256: string, tamanho: number, rondas: { ronda: number, titulo: string }[], notas: string }} Entrada */
/** @typedef {{ versao: string, data: string, sha256: string, tamanho: number, commit: string, alteracoes: string[] }} EntradaNightly */

/** As secções `## Round N — título (vVERSÃO)` do CHANGELOG, pela ordem do ficheiro. @param {string} changelog @returns {Ronda[]} */
function rondasDoChangelog(changelog) {
    /** @type {Ronda[]} */
    const rondas = [];
    /** @type {string[] | null} */
    let corpo = null;
    for (const linha of String(changelog).split('\n')) {
        const m = TITULO.exec(linha);
        if (m) {
            corpo = [linha];
            rondas.push({ ronda: Number(m[1]), titulo: m[2].trim(), versao: m[3], texto: '' });
        } else if (/^## /.test(linha)) {
            corpo = null;
        } else if (corpo) {
            corpo.push(linha);
        }
        if (corpo && rondas.length) rondas[rondas.length - 1].texto = `${corpo.join('\n').trimEnd()}\n`;
    }
    return rondas;
}

/**
 * As rondas que uma release traz: da ronda da versão até à seguinte à da release anterior (só a dela, se não houver anterior).
 * @param {Ronda[]} rondas @param {string} versao @param {string | null} anterior
 */
function rondasDaRelease(rondas, versao, anterior) {
    const ronda = rondas.find(r => r.versao === versao);
    if (!ronda) throw new Error(`O CHANGELOG não tem a ronda da v${versao}.`);
    const desde = anterior ? (rondas.find(r => r.versao === anterior)?.ronda ?? ronda.ronda - 1) : ronda.ronda - 1;
    return rondas.filter(r => r.ronda > desde && r.ronda <= ronda.ronda).sort((a, b) => b.ronda - a.ronda);
}

/** As notas de uma release: as secções das rondas dela, tal e qual. @param {Ronda[]} rondas */
function notasDaRelease(rondas) {
    return rondas.map(r => r.texto.trimEnd()).join('\n\n') + '\n';
}

/** @param {unknown} e @returns {e is Entrada} */
function entradaValida(e) {
    const x = /** @type {any} */ (e);
    return Boolean(x) && versaoValida(x.versao) && !NIGHTLY.test(x.versao) && (x.onde === 'raiz' || x.onde === 'beta') && DATA.test(x.data)
        && SHA256.test(x.sha256) && Number.isInteger(x.tamanho) && x.tamanho > 0 && x.notas === `notas/sniper-v${x.versao}.md`
        && Array.isArray(x.rondas) && x.rondas.length <= 200
        && x.rondas.every((/** @type {any} */ r) => Number.isInteger(r?.ronda) && typeof r?.titulo === 'string' && r.titulo.length <= 300);
}

/** @param {unknown} e @returns {e is EntradaNightly} */
function entradaNightlyValida(e) {
    const x = /** @type {any} */ (e);
    return Boolean(x) && typeof x.versao === 'string' && NIGHTLY.test(x.versao) && DATA.test(x.data) && SHA256.test(x.sha256)
        && Number.isInteger(x.tamanho) && x.tamanho > 0 && /^[0-9a-f]{40}$/.test(x.commit) && Array.isArray(x.alteracoes)
        && x.alteracoes.length <= 30 && x.alteracoes.every((/** @type {any} */ a) => typeof a === 'string' && a.length <= 300);
}

/** @param {string | null | undefined} texto @param {(e: unknown) => boolean} valida @param {string} qual */
function ler(texto, valida, qual) {
    if (texto === null || texto === undefined || texto === '') return { formato: 1, releases: [] };
    let j;
    try { j = JSON.parse(texto); } catch { throw new Error(`O histórico ${qual} não é JSON.`); }
    if (!j || j.formato !== 1 || !Array.isArray(j.releases) || !j.releases.every(valida)) throw new Error(`O histórico ${qual} tem uma entrada que não se percebe.`);
    return { formato: 1, releases: j.releases };
}

/** O `releases.json`; vazio se ainda não existe. @param {string | null | undefined} texto @returns {{ formato: number, releases: Entrada[] }} */
const lerHistorico = texto => /** @type {any} */ (ler(texto, entradaValida, 'das releases'));
/** O `nightly/releases.json`. @param {string | null | undefined} texto @returns {{ formato: number, releases: EntradaNightly[] }} */
const lerHistoricoNightly = texto => /** @type {any} */ (ler(texto, entradaNightlyValida, 'das nightlies'));

/** A release do histórico imediatamente antes desta versão, ou null. @param {{ releases: Entrada[] }} h @param {string} versao */
function anterior(h, versao) {
    return h.releases.filter(e => compararVersoes(e.versao, versao) < 0).sort((a, b) => compararVersoes(b.versao, a.versao))[0] ?? null;
}

/** Junta uma release (substitui a mesma versão), a mais recente primeiro. @param {{ releases: Entrada[] }} h @param {Entrada} e */
function juntar(h, e) {
    if (!entradaValida(e)) throw new Error(`A entrada da v${/** @type {any} */ (e)?.versao} para o histórico não se percebe.`);
    return { formato: 1, releases: [e, ...h.releases.filter(x => x.versao !== e.versao)].sort((a, b) => compararVersoes(b.versao, a.versao)) };
}

/** Junta uma nightly e guarda só as últimas 14. @param {{ releases: EntradaNightly[] }} h @param {EntradaNightly} e */
function juntarNightly(h, e) {
    if (!entradaNightlyValida(e)) throw new Error(`A entrada da nightly v${/** @type {any} */ (e)?.versao} não se percebe.`);
    const todas = [e, ...h.releases.filter(x => x.versao !== e.versao)].sort((a, b) => compararVersoes(b.versao, a.versao));
    return { formato: 1, releases: todas.slice(0, MAX_NIGHTLIES) };
}

module.exports = { rondasDoChangelog, rondasDaRelease, notasDaRelease, lerHistorico, lerHistoricoNightly, anterior, juntar, juntarNightly, entradaValida, entradaNightlyValida };
