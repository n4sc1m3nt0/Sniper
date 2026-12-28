'use strict';
/**
 * I1 (C3.10, D207): as datas de início e fim das inscrições, lidas do HTML da lista de inscrições, sem browser.
 * Puro: recebe texto, devolve dados; não lê ficheiros nem abre o site. O formato do portal é «DD-MM-AAAA HH:MM» em hora do portal;
 * aqui fica `{ dia: 'AAAA-MM-DD', hora: 'HH:MM' }`, o mesmo feitio do `diaExecucao` da config, sem conversões de fuso.
 *
 * Falha fechado: uma data ilegível ou impossível vira `null` com um aviso (só o código da UC e o motivo, nunca o valor lido).
 * Uma célula vazia é «ainda sem data» (a lista do 2.º semestre vem assim antes de abrirem as datas) e não é aviso.
 */

/**
 * @typedef {{ dia: string, hora: string }} DataHora
 * @typedef {{ codigo: string, nome: string, regime: string, inicio: DataHora | null, fim: DataHora | null, semLigacao?: boolean, temTurma?: boolean }} UCComDatas
 * @typedef {{ codigo: string, campo: 'inicio' | 'fim' | 'lista', motivo: 'data-invalida' | 'fim-antes-do-inicio' | 'sem-tabela' }} AvisoDeDatas
 * @typedef {{ inicio: DataHora, fim: DataHora, ucs: string[] }} GrupoDeDatas
 */

const ENTIDADES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** R565 (D496): o código de uma cadeira: letras e números, com pelo menos um número. O comprimento muda de faculdade para faculdade. */
const CODIGO_DE_CADEIRA = /^(?=.*\d)[A-Za-z0-9][\w.-]{0,19}$/;

/** @param {string} html */
function textoDe(html) {
    return html
        .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, '') // notas de rodapé: «Análise Matemática II<sup>*</sup>» é um nome sem asterisco
        .replace(/<[^>]*>/g, '')
        .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (todo, dec, hex, nome) => {
            if (dec || hex) return String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16));
            return ENTIDADES[/** @type {keyof typeof ENTIDADES} */ (String(nome).toLowerCase())] ?? todo;
        })
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * «DD-MM-AAAA HH:MM» com data e hora que existem; qualquer outra coisa é `null`.
 * @param {string} texto
 * @returns {DataHora | null}
 */
function lerDataHora(texto) {
    const m = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2})$/.exec(texto);
    if (!m) return null;
    const [dia, mes, ano, hora, minuto] = m.slice(1).map(Number);
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia || hora > 23 || minuto > 59) return null;
    return { dia: `${m[3]}-${m[2]}-${m[1]}`, hora: `${m[4]}:${m[5]}` };
}

/** @param {DataHora} d */
const chave = d => `${d.dia} ${d.hora}`;

/**
 * Lê as UCs da lista e as suas datas. R564: uma linha da mesma tabela sem a ligação «Inscrições» também conta, marcada com `semLigacao`.
 * @param {unknown} html
 * @returns {{ ucs: UCComDatas[], avisos: AvisoDeDatas[] }}
 */
function lerDatasDaLista(html) {
    /** @type {UCComDatas[]} */
    const ucs = [];
    /** @type {AvisoDeDatas[]} */
    const avisos = [];
    if (typeof html === 'string') {
        /** @type {string[]} */
        let cabecalhos = [];
        for (const [, interior] of html.matchAll(/<tr\b[^>]*>((?:(?!<tr\b)[\s\S])*?)<\/tr>/gi)) { // só linhas folha: sem outra <tr> lá dentro
            if (/<th\b/i.test(interior)) {
                cabecalhos = [...interior.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(c => textoDe(c[1]));
                continue;
            }
            const semLigacao = !/>\s*Inscrições\s*</i.test(interior);
            const celulas = [...interior.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c => textoDe(c[1]));
            if (semLigacao && !(cabecalhos.length === celulas.length && [/^código$/i, /^nome$/i, /^regime$/i].every(n => cabecalhos.some(t => n.test(t))) && CODIGO_DE_CADEIRA.test(celulas[cabecalhos.findIndex(t => /^código$/i.test(t))]))) continue;
            const coluna = (/** @type {RegExp} */ nome, /** @type {number} */ porOmissao) => {
                const i = cabecalhos.findIndex(t => nome.test(t));
                return celulas[i >= 0 && cabecalhos.length === celulas.length ? i : porOmissao] || '';
            };
            const codigo = coluna(/^código$/i, 0);
            const bruto = { inicio: coluna(/^data início/i, 4), fim: coluna(/^data fim/i, 5) };
            const temTurma = cabecalhos.length === celulas.length && /[\p{L}\d]/u.test(celulas[cabecalhos.findIndex(t => /^turmas$/i.test(t))] ?? ''); // R565
            const inicio = lerDataHora(bruto.inicio);
            const fim = lerDataHora(bruto.fim);
            if (bruto.inicio && !inicio) avisos.push({ codigo, campo: 'inicio', motivo: 'data-invalida' });
            if (bruto.fim && !fim) avisos.push({ codigo, campo: 'fim', motivo: 'data-invalida' });
            if (inicio && fim && chave(fim) < chave(inicio)) avisos.push({ codigo, campo: 'fim', motivo: 'fim-antes-do-inicio' });
            ucs.push({ codigo, nome: coluna(/^nome$/i, 1), regime: coluna(/^regime$/i, 2), inicio, fim, ...(temTurma ? { temTurma } : {}), ...(semLigacao ? { semLigacao } : {}) });
        }
    }
    if (!ucs.length) avisos.push({ codigo: '', campo: 'lista', motivo: 'sem-tabela' });
    return { ucs, avisos };
}

/**
 * D207: as datas são as mesmas para todas as UCs que as têm? Uma UC só entra num grupo com as duas datas legíveis; as outras ficam em `semData`.
 * `iguais` só é verdade com um único par de datas: sem nenhuma data não há nada para comparar.
 * @param {UCComDatas[]} ucs
 * @returns {{ iguais: boolean, grupos: GrupoDeDatas[], semData: string[] }}
 */
function analisarDatas(ucs) {
    /** @type {Map<string, GrupoDeDatas>} */
    const grupos = new Map();
    /** @type {string[]} */
    const semData = [];
    for (const uc of ucs) {
        if (!uc.inicio || !uc.fim) { semData.push(uc.codigo); continue; }
        const k = `${chave(uc.inicio)} → ${chave(uc.fim)}`;
        const grupo = grupos.get(k) ?? { inicio: uc.inicio, fim: uc.fim, ucs: [] };
        grupo.ucs.push(uc.codigo);
        grupos.set(k, grupo);
    }
    return { iguais: grupos.size === 1, grupos: [...grupos.values()], semData };
}

module.exports = { lerDatasDaLista, analisarDatas, textoDe, CODIGO_DE_CADEIRA };
