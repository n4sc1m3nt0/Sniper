'use strict';
/**
 * R497 (D413): as peças comuns às releases, para o `scripts/atualizar.js`, o `scripts/lancar-r2.js` e o aviso de versão nova da CLI.
 * Puras: só leem o texto que lhes dão.
 */

// R515 (D424): a nightly junta `.nightly.<AAAAMMDDhhmm>` (UTC) à beta do main: vem depois dela e antes da beta seguinte.
const VERSAO = /^(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+)(?:\.nightly\.(\d{12}))?)?$/;

/** Uma versão do sniper (`2.1.0-beta.N` ou `X.Y.Z`); nada mais passa, porque o texto entra em nomes de ficheiros e pastas. @param {unknown} v */
function versaoValida(v) {
    return typeof v === 'string' && VERSAO.test(v);
}

/**
 * Compara duas versões: > 0 se `a` é mais nova, < 0 se mais antiga, 0 se iguais. Uma sem beta vem depois de todas as betas da mesma X.Y.Z.
 * @param {string} a @param {string} b
 */
function compararVersoes(a, b) {
    const pa = VERSAO.exec(a), pb = VERSAO.exec(b);
    if (!pa || !pb) throw new Error(`Versão ilegível: ${!pa ? a : b}`);
    for (let i = 1; i <= 3; i++) if (Number(pa[i]) !== Number(pb[i])) return Number(pa[i]) - Number(pb[i]);
    const beta = (/** @type {RegExpExecArray} */ m) => (m[4] === undefined ? Infinity : Number(m[4]));
    const [ba, bb] = [beta(pa), beta(pb)];
    if (ba !== bb) return ba > bb ? 1 : -1;
    const [na, nb] = [pa[5] ?? '', pb[5] ?? '']; // sem nightly ('') antes de qualquer nightly; as horas têm todas 12 algarismos
    return na === nb ? 0 : na > nb ? 1 : -1;
}

/** O BASE_URL de que o instalador vai buscar a release (a linha `BASE_URL="${SNIPER_BASE_URL:-…}"`). @param {string} texto */
function baseUrlDoInstalador(texto) {
    const m = /^BASE_URL="\$\{SNIPER_BASE_URL:-(https:\/\/[^}"]+)\}"$/m.exec(texto);
    if (!m) throw new Error('Não encontrei o BASE_URL no instalar.sh.');
    return m[1];
}

/** A chave pública Ed25519 embutida no instalador (`CHAVE_OFICIAL='…'`). @param {string} texto */
function chaveDoInstalador(texto) {
    const m = /^CHAVE_OFICIAL='(-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----)'$/m.exec(texto);
    if (!m) throw new Error('Não encontrei a CHAVE_OFICIAL no instalar.sh.');
    return `${m[1]}\n`;
}

/** A chave pública das nightlies (`CHAVE_NIGHTLY='…'`, R515, D424): só esta assina o canal nightly, e nunca outro. @param {string} texto */
function chaveNightlyDoInstalador(texto) {
    const m = /^CHAVE_NIGHTLY='(-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----)'$/m.exec(texto);
    if (!m) throw new Error('Não encontrei a CHAVE_NIGHTLY no instalar.sh.');
    return `${m[1]}\n`;
}

/**
 * O `latest.json`, validado: a versão tem a forma de uma versão e o zip é `sniper-v<versão>.zip`, como o instalador exige.
 * @param {string} texto
 * @returns {{ versao: string, ficheiro: string, sha256: string | null }}
 */
function lerLatest(texto) {
    let j;
    try { j = JSON.parse(texto); } catch { throw new Error('o latest.json não é JSON.'); }
    if (!j || !versaoValida(j.versao) || j.ficheiro !== `sniper-v${j.versao}.zip`) throw new Error('o latest.json não tem a forma de uma release do sniper.');
    const sha256 = typeof j.sha256 === 'string' && /^[0-9a-f]{64}$/.test(j.sha256) ? j.sha256 : null;
    return { versao: j.versao, ficheiro: j.ficheiro, sha256 };
}

/**
 * R530: o instalador como se publica num canal. No beta, o canal por omissão passa a ser o beta, para o comando dos testers não
 * precisar de opções; muda só a linha `CANAL_POR_OMISSAO="stable"`, e sem ela recusa.
 * @param {string} texto @param {string} canal
 */
function instaladorDoCanal(texto, canal) {
    if (canal === 'stable') return texto;
    const linha = /^CANAL_POR_OMISSAO="stable"$/m;
    if (!linha.test(texto)) throw new Error('o instalar.sh não tem a linha CANAL_POR_OMISSAO="stable": não sei fazer o instalador do canal.');
    return texto.replace(linha, `CANAL_POR_OMISSAO="${canal}"`);
}

module.exports = { versaoValida, compararVersoes, baseUrlDoInstalador, chaveDoInstalador, chaveNightlyDoInstalador, lerLatest, instaladorDoCanal };
