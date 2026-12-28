'use strict';
/**
 * Beta D2 (decisão 20 da R440, U2): as quatro perguntas do passo «As tuas preferências» do iA, em texto simples, e a sua tradução para as
 * preferências de horário do otimizador (`preferenciasHorario`). A CLI pergunta e passa as respostas ao autopiloto numa só opção:
 * `--preferencias livres=seg,sex;periodo=manha;almoco=sim;buracos=sim`. Puro: sem ficheiros, sem rede.
 *
 * Falha fechado: uma resposta mal escrita é recusada com a razão; nunca se adivinha uma preferência.
 * As respostas mandam nas quatro coisas que perguntam (dias livres, período, almoço, buracos); o resto das preferências do config (horas
 * indisponíveis, calendário, pesos, docentes, edifícios, horas por dia) fica como está.
 */

const { contar } = require('./plural');
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
/** @type {Record<string, { inicio: string, fim: string } | null>} */
const PERIODOS = { manha: { inicio: '08:00', fim: '13:00' }, tarde: { inicio: '13:00', fim: '20:00' }, noite: { inicio: '18:00', fim: '23:59' }, qualquer: null };
const ALMOCO = { inicio: '12:00', fim: '14:30', minutos: 60 };
const BURACO_MAXIMO_MIN = 90;
const CHAVES = ['livres', 'periodo', 'almoco', 'buracos'];
// R525 (D436): duas perguntas opcionais; sem elas na linha de comandos, o config fica como está.
const CHAVES_OPCIONAIS = ['edificio', 'horas'];
const MUDANCA_DE_EDIFICIO_MIN = 15;
/** @type {Record<string, number | null>} */
const HORAS_POR_DIA = { qualquer: null, 6: 6, 8: 8 };
/** Os campos das preferências que as quatro perguntas decidem (as outras ficam). */
const CAMPOS_DO_PASSO = ['diasLivres', 'janelasPreferidas', 'almocoLivre', 'buracoMaximo'];

/** @typedef {{ diasLivres: string[], periodo: 'manha' | 'tarde' | 'noite' | 'qualquer', almoco: boolean, buracos: boolean, edificio?: boolean, horas?: number | null }} PreferenciasSimples */

/** @param {string | undefined} valor @param {string} chave */
function simOuNao(valor, chave) {
    if (valor === 'sim') return true;
    if (valor === 'nao') return false;
    throw new Error(`--preferencias: «${chave}» tem de ser «sim» ou «nao».`);
}

/**
 * @param {string} texto
 * @returns {PreferenciasSimples}
 */
function lerPreferenciasSimples(texto) {
    /** @type {Map<string, string>} */
    const pares = new Map();
    for (const parte of String(texto).split(';').filter(p => p !== '')) {
        const i = parte.indexOf('=');
        const chave = i < 0 ? parte : parte.slice(0, i);
        if (!CHAVES.includes(chave) && !CHAVES_OPCIONAIS.includes(chave)) throw new Error(`--preferencias: «${chave}» desconhecido (só ${[...CHAVES, ...CHAVES_OPCIONAIS].join(', ')}).`);
        if (pares.has(chave)) throw new Error(`--preferencias: «${chave}» repetido.`);
        pares.set(chave, i < 0 ? '' : parte.slice(i + 1));
    }
    for (const chave of CHAVES) if (!pares.has(chave)) throw new Error(`--preferencias: falta «${chave}».`);
    const diasLivres = /** @type {string} */ (pares.get('livres')).split(',').filter(d => d !== '');
    for (const dia of diasLivres) if (!DIAS.includes(dia)) throw new Error(`--preferencias: «${dia}» não é um dia de aulas (${DIAS.join(', ')}).`);
    if (new Set(diasLivres).size !== diasLivres.length) throw new Error('--preferencias: dia livre repetido.');
    const diasDoOtimizador = diasLivres.map(d => (d === 'sab' ? 'sáb' : d)); // na linha de comandos vai sem acento; no config, como o otimizador
    const periodo = /** @type {string} */ (pares.get('periodo'));
    if (!(periodo in PERIODOS)) throw new Error('--preferencias: «periodo» tem de ser manha, tarde, noite ou qualquer.');
    const horas = pares.get('horas');
    if (horas !== undefined && !Object.hasOwn(HORAS_POR_DIA, horas)) throw new Error('--preferencias: «horas» tem de ser 6, 8 ou qualquer.');
    return {
        diasLivres: diasDoOtimizador, periodo: /** @type {PreferenciasSimples['periodo']} */ (periodo),
        almoco: simOuNao(pares.get('almoco'), 'almoco'), buracos: simOuNao(pares.get('buracos'), 'buracos'),
        ...(pares.has('edificio') ? { edificio: simOuNao(pares.get('edificio'), 'edificio') } : {}),
        ...(horas !== undefined ? { horas: HORAS_POR_DIA[horas] } : {})
    };
}

/**
 * As respostas em preferências de horário: só os campos que pedem alguma coisa (um «qualquer» ou um «nao» não escreve nada).
 * @param {PreferenciasSimples} simples
 * @returns {import('./otimizador').PreferenciasHorario}
 */
function paraPreferenciasHorario(simples) {
    const janela = PERIODOS[simples.periodo];
    return {
        diasLivres: [...simples.diasLivres],
        ...(janela ? { janelasPreferidas: [{ ...janela }] } : {}),
        ...(simples.almoco ? { almocoLivre: { ...ALMOCO } } : {}),
        ...(simples.buracos ? { buracoMaximo: BURACO_MAXIMO_MIN } : {}),
        ...(simples.edificio ? { mudancaEdificioMax: MUDANCA_DE_EDIFICIO_MIN } : {}),
        ...(typeof simples.horas === 'number' ? { maxHorasPorDia: simples.horas } : {})
    };
}

/**
 * As preferências do config com as respostas por cima: as quatro perguntas substituem os seus campos (mesmo para os tirar); o resto fica.
 * @param {Record<string, any> | undefined} doConfig
 * @param {PreferenciasSimples} simples
 */
function juntarPreferencias(doConfig, simples) {
    const decididos = [...CAMPOS_DO_PASSO, ...('edificio' in simples ? ['mudancaEdificioMax'] : []), ...('horas' in simples ? ['maxHorasPorDia'] : [])]; // R525: as opcionais só mandam quando vêm
    const resto = Object.fromEntries(Object.entries(doConfig ?? {}).filter(([campo]) => !decididos.includes(campo)));
    return { ...resto, ...paraPreferenciasHorario(simples) };
}

/**
 * Uma linha que diz as preferências das quatro perguntas (para o diff e para o ecrã).
 * @param {Record<string, any> | undefined} p
 */
function resumoDasPreferencias(p) {
    const partes = [];
    if (Array.isArray(p?.diasLivres) && p.diasLivres.length) partes.push(`dias livres: ${p.diasLivres.join(', ')}`);
    for (const j of Array.isArray(p?.janelasPreferidas) ? p.janelasPreferidas : []) partes.push(`aulas ${j.inicio}–${j.fim}`);
    if (p?.almocoLivre) partes.push('almoço livre');
    if (typeof p?.buracoMaximo === 'number') partes.push(`buracos até ${p.buracoMaximo} min`);
    if (typeof p?.mudancaEdificioMax === 'number') partes.push('sem mudar de edifício entre aulas seguidas');
    if (typeof p?.maxHorasPorDia === 'number') partes.push(`até ${p.maxHorasPorDia} h por dia`);
    if (Array.isArray(p?.docentes?.preferidos) && p.docentes.preferidos.length) partes.push(`${contar(p.docentes.preferidos.length, 'docente preferido', 'docentes preferidos')}`);
    if (Array.isArray(p?.docentes?.evitar) && p.docentes.evitar.length) partes.push(`${contar(p.docentes.evitar.length, 'docente')} a evitar`);
    return partes.length ? partes.join(' · ') : 'sem preferências';
}

/**
 * R526 (item 1): os docentes escolhidos depois da primeira proposta (`--docentes preferir=A|B;evitar=C`). Os nomes vêm da lista que o próprio
 * iA leu; um nome nas duas listas recusa-se.
 * @param {string} texto
 * @returns {{ preferidos: string[], evitar: string[] }}
 */
function lerDocentesDoPasso(texto) {
    /** @type {Record<string, string[]>} */
    const listas = { preferir: [], evitar: [] };
    for (const parte of String(texto).split(';').filter(p => p !== '')) {
        const i = parte.indexOf('=');
        const chave = i < 0 ? parte : parte.slice(0, i);
        if (!(chave in listas)) throw new Error(`--docentes: «${chave}» desconhecido (só preferir e evitar).`);
        listas[chave] = parte.slice(i + 1).split('|').map(n => n.trim()).filter(Boolean);
    }
    if (listas.preferir.some(n => listas.evitar.includes(n))) throw new Error('--docentes: um docente não pode estar nas duas listas.');
    return { preferidos: listas.preferir, evitar: listas.evitar };
}

/**
 * As preferências com os docentes escolhidos por cima (listas vazias tiram os docentes).
 * @param {Record<string, any>} preferencias @param {{ preferidos: string[], evitar: string[] }} docentes
 */
function juntarDocentes(preferencias, docentes) {
    const { docentes: _antes, ...resto } = preferencias ?? {};
    const lista = { ...(docentes.preferidos.length ? { preferidos: docentes.preferidos } : {}), ...(docentes.evitar.length ? { evitar: docentes.evitar } : {}) };
    return Object.keys(lista).length ? { ...resto, docentes: lista } : resto;
}

module.exports = { lerDocentesDoPasso, juntarDocentes, lerPreferenciasSimples, paraPreferenciasHorario, juntarPreferencias, resumoDasPreferencias, DIAS, CAMPOS_DO_PASSO };
