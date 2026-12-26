// R516 (D426): a página Releases desenha-se a partir do histórico que o lançador e o CI escrevem no R2 (src/historico-releases.js). O
// Worker lê a casca (site/src/pages/releases.astro, com os marcadores <!--releases:…-->) e põe lá os cartões. Ninguém escreve cartões
// à mão. Todo o texto que vem do R2 passa pelo `escapar`: nada de HTML nem de ligações vindas de lá.
import historico from '../src/historico-releases.js';

const { lerHistorico, lerHistoricoNightly } = historico;
const DATA = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Lisbon' });

/** @param {string} t */
export const escapar = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** O texto de uma linha: `código` e **negrito**; as ligações ficam só com o texto. @param {string} t */
export function emLinha(t) {
    return String(t).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').split('`')
        .map((p, i) => (i % 2 ? `<code>${escapar(p)}</code>` : escapar(p).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')))
        .join('');
}

/** As notas (Markdown): títulos, listas e parágrafos. @param {string} md */
export function markdown(md) {
    const blocos = [];
    /** @type {string[] | null} */ let lista = null;
    /** @type {string[] | null} */ let paragrafo = null;
    const fechar = () => {
        if (lista) blocos.push(`<ul class="pontos">${lista.map(l => `<li>${emLinha(l)}</li>`).join('')}</ul>`);
        if (paragrafo) blocos.push(`<p>${emLinha(paragrafo.join(' '))}</p>`);
        lista = null; paragrafo = null;
    };
    for (const linha of String(md).split('\n')) {
        const titulo = /^#{2,4}\s+(.*)$/.exec(linha);
        if (titulo) { fechar(); blocos.push(`<h4>${emLinha(titulo[1])}</h4>`); continue; }
        if (!linha.trim()) { fechar(); continue; }
        const item = /^[-*]\s+(.*)$/.exec(linha);
        if (item) { if (paragrafo) fechar(); (lista ??= []).push(item[1]); continue; }
        if (lista && /^\s+/.test(linha)) { lista[lista.length - 1] += ` ${linha.trim()}`; continue; }
        if (lista) fechar();
        (paragrafo ??= []).push(linha.trim());
    }
    fechar();
    return blocos.join('');
}

const dataPt = (/** @type {string} */ iso) => `<time datetime="${escapar(iso)}">${escapar(DATA.format(new Date(iso)))}</time>`;
const mb = (/** @type {number} */ n) => `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
/** As notas sem o título (já está no cartão), partidas na introdução, que fica à vista, no que mudou e nos detalhes técnicos (R549). @param {string | null} notas */
function partir(notas) {
    const [corpo, tecnicos = ''] = String(notas ?? '').replace(/^\s*# .*\n?/, '').split(/^## Detalhes técnicos[ \t]*\r?$/m);
    const i = corpo.search(/^## /m);
    return i < 0 ? { introducao: corpo, resto: '', tecnicos } : { introducao: corpo.slice(0, i), resto: corpo.slice(i), tecnicos };
}
const maiuscula = (/** @type {string} */ t) => t.charAt(0).toUpperCase() + t.slice(1);
const etiqueta = (/** @type {boolean} */ sim) => (sim ? ' <span class="etiqueta">mais recente</span>' : '');
const ficha = (/** @type {{ tamanho: number, sha256: string }} */ e, extra = '') =>
    `<p class="ficha"><span>${mb(e.tamanho)}</span><span>sha256 <code title="${escapar(e.sha256)}">${escapar(e.sha256.slice(0, 12))}…</code></span>${extra}</p>`;

/**
 * Só o cartão mais recente de cada secção diz onde se instala (R517, D427): as stable na página Instalar, as betas só com a conta
 * dos testers. As versões antigas não se instalam.
 * @param {any} e @param {string | null} notas @param {{ primeira: boolean }} o
 */
function cartao(e, notas, { primeira }) {
    const onde = !primeira ? '' : e.versao.includes('-') ? 'Só para beta testers: instala-se com a conta do site'
        : 'Pública: é a que o comando da página <a href="/instalar">Instalar</a> instala';
    const { introducao, resto, tecnicos } = partir(notas);
    return `<article class="versao" id="v-${escapar(e.versao)}"><h3>v${escapar(e.versao)}${etiqueta(primeira)}</h3>`
        + `<p class="data">${dataPt(e.data)}</p>${onde ? `<p class="onde">${onde}</p>` : ''}`
        + e.rondas.map((/** @type {any} */ r) => `<p class="titulo">${emLinha(maiuscula(r.titulo))}</p>`).join('') + markdown(introducao)
        + (resto ? `<details class="notas"${primeira ? ' open' : ''}><summary>O que mudou</summary>${markdown(resto)}</details>` : '')
        + (tecnicos.trim() ? `<details class="notas tecnicas"><summary>Detalhes técnicos</summary>${markdown(tecnicos)}</details>` : '')
        + `${ficha(e)}</article>`;
}

/** @param {any} e @param {boolean} primeira */
function cartaoNightly(e, primeira) {
    return `<article class="versao" id="v-${escapar(e.versao)}"><h3>v${escapar(e.versao)}${etiqueta(primeira)}</h3>`
        + `<p class="data">${dataPt(e.data)}</p>`
        + `${ficha(e, `<span>commit <code>${escapar(e.commit.slice(0, 7))}</code></span>`)}</article>`;
}

const vazio = (/** @type {string} */ t) => `<p class="vazio">${t}</p>`;

/** O histórico, ou vazio se não se lê (a página abre na mesma). @param {() => any} ler */
function ouVazio(ler) {
    try { return ler(); } catch { return { formato: 1, releases: [] }; }
}

/**
 * A página inteira: a casca com os cartões no lugar dos marcadores.
 * @param {string} casca @param {{ historico: string | null, nightly: string | null, notas?: Record<string, string | null> }} dados
 */
export function paginaReleases(casca, { historico: textoHistorico, nightly: textoNightly, notas = {} }) {
    const h = ouVazio(() => lerHistorico(textoHistorico));
    const n = ouVazio(() => lerHistoricoNightly(textoNightly));
    const stable = h.releases.filter((/** @type {any} */ e) => !e.versao.includes('-'));
    const beta = h.releases.filter((/** @type {any} */ e) => e.versao.includes('-'));
    const primeiraStable = (beta[0]?.versao ?? '2.1.0').split('-')[0];
    const secoes = {
        resumo: `<ul class="canais">${[
            ['stable', 'Stable', stable[0] ? `v${escapar(stable[0].versao)}` : 'ainda não há'],
            ['beta', 'Beta', beta[0] ? `v${escapar(beta[0].versao)}` : 'ainda não há'],
            ['nightly', 'Nightly', n.releases[0] ? `v${escapar(n.releases[0].versao)}` : 'ainda não há']
        ].map(([id, nome, v]) => `<li><a href="#${id}">${nome}</a> <span>${v}</span></li>`).join('')}</ul>`,
        stable: stable.length
            ? stable.map((/** @type {any} */ e, i) => cartao(e, notas[e.versao] ?? null, { primeira: i === 0 })).join('')
            : vazio(`Ainda não há uma versão stable, e por isso ainda não há instalação pública. A primeira vai ser a ${escapar(primeiraStable)}, quando as betas estiverem testadas. Até lá, o sniper é só para os <a href="/testers">beta testers</a>.`),
        beta: beta.length
            ? beta.map((/** @type {any} */ e, i) => cartao(e, notas[e.versao] ?? null, { primeira: i === 0 })).join('')
            : vazio('Ainda não há betas.'),
        nightly: n.releases.length ? n.releases.map((/** @type {any} */ e, i) => cartaoNightly(e, i === 0)).join('') : vazio('Ainda não há nightlies.')
    };
    let html = casca;
    for (const [marca, conteudo] of Object.entries(secoes)) html = html.replace(`<!--releases:${marca}-->`, () => conteudo);
    return { html, versoes: h.releases.map((/** @type {any} */ e) => ({ versao: e.versao, notas: e.notas })) };
}

/** As versões cujas notas se devem ler do R2 (só as do `releases.json`). @param {string | null} textoHistorico */
export function notasPorLer(textoHistorico) {
    return ouVazio(() => lerHistorico(textoHistorico)).releases.map((/** @type {any} */ e) => ({ versao: e.versao, chave: e.notas }));
}
