'use strict';
/**
 * I2a (C3.10): a tabela de turmas de uma página de UC (turma, aulas, vagas, estado), lida do HTML sem browser.
 * Puro: recebe texto, devolve dados; não lê ficheiros nem abre o site. Lê todas as tabelas da página que tenham as colunas «Turma» e «Vagas»
 * (a página 04 tem duas). Não lê docentes: o iA não precisa deles e são dados de terceiros.
 *
 * O estado de cada turma, pela coluna «Inscrever»:
 * - `escolhida`: a caixa «inscrever» está marcada (a turma está inscrita ou selecionada; este parser não distingue, e «incerto» nunca é «falhado»);
 * - `livre`: a caixa existe e está por marcar; `sem-vagas`: o site escreve «Sem vagas» em vez da caixa;
 * - `sem-coluna`: a página não tem a coluna «Inscrever» (as inscrições ainda não abriram).
 * Falha fechado: vagas ilegíveis vão a `null` com um aviso, e uma linha que não bate com o cabeçalho não entra.
 */
const { textoDe } = require('./datasLista');
const { tipoTurma } = require('./horarios');
const { TIPO_DE_TURMA } = require('./turmaNaLista');

/**
 * @typedef {'escolhida' | 'livre' | 'sem-vagas' | 'sem-coluna'} EstadoDaTurma
 * @typedef {{ codigo: string, tipo: string, id: string | null, aulas: number | null, vagas: number | null, estado: EstadoDaTurma }} TurmaDaPagina
 * @typedef {{ campo: 'vagas' | 'estado' | 'linha' | 'pagina', motivo: 'vagas-ilegivel' | 'estado-desconhecido' | 'linha-inesperada' | 'sem-tabela', turma?: string }} AvisoDeTurma
 */

/** @param {string} texto @returns {number | null} */
const inteiro = texto => (/^\d+$/.test(texto) ? Number(texto) : null);

/**
 * R565 (D496): o tipo da turma é o que o site escreve na caixa da linha (`alt="TP"`): é por ele que só deixa marcar uma turma de cada tipo, e serve para
 * qualquer feitio de código. Um código que já diz o seu tipo («TP1») fica com esse; sem a marca, tira-se do código.
 * @param {string} codigo @param {string} linha o HTML da linha
 */
function tipoNaPagina(codigo, linha) {
    const caixa = /<input\b[^>]*name="visibilidade"[^>]*>/i.exec(linha)?.[0] ?? '';
    return tipoDaMarca(codigo, textoDe(/\salt="([^"]*)"/i.exec(caixa)?.[1] ?? '').toUpperCase());
}

/** @param {string} codigo @param {string} marcado o que a página escreve na caixa */
function tipoDaMarca(codigo, marcado) {
    return /^[A-Z]+(?:\/[A-Z]+)*\d+$/.test(codigo) || !TIPO_DE_TURMA.test(marcado) ? tipoTurma(codigo) : marcado;
}

/**
 * @param {unknown} html
 * @returns {{ turmas: TurmaDaPagina[], avisos: AvisoDeTurma[] }}
 */
function lerTurmasDaPagina(html) {
    /** @type {TurmaDaPagina[]} */
    const turmas = [];
    /** @type {AvisoDeTurma[]} */
    const avisos = [];
    if (typeof html === 'string') {
        /** @type {string[]} */
        let cabecalhos = [];
        for (const [, interior] of html.matchAll(/<tr\b[^>]*>((?:(?!<tr\b)[\s\S])*?)<\/tr>/gi)) { // só linhas folha: sem outra <tr> lá dentro
            if (/<th\b/i.test(interior)) {
                cabecalhos = [...interior.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(c => textoDe(c[1]));
                continue;
            }
            const indice = (/** @type {RegExp} */ nome) => cabecalhos.findIndex(t => nome.test(t));
            const iTurma = indice(/^turma$/i);
            const iVagas = indice(/^vagas$/i);
            if (iTurma < 0 || iVagas < 0 || !/name="visibilidade"/i.test(interior)) continue;
            const brutas = [...interior.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1]);
            if (brutas.length !== cabecalhos.length) { avisos.push({ campo: 'linha', motivo: 'linha-inesperada' }); continue; }
            const codigo = textoDe(brutas[iTurma]);
            const vagas = inteiro(textoDe(brutas[iVagas]));
            if (vagas === null) avisos.push({ campo: 'vagas', motivo: 'vagas-ilegivel', turma: codigo });
            const iAulas = indice(/^número aulas/i);
            const iInscrever = indice(/^inscrever$/i);
            const id = /name="visibilidade"[^>]*\svalue="(\d+)"/i.exec(interior)?.[1] ?? null;
            /** @type {EstadoDaTurma | null} */
            let estado = null;
            if (iInscrever < 0) estado = 'sem-coluna';
            else if (/name="inscrever"/i.test(brutas[iInscrever])) estado = /\schecked\b/i.test(brutas[iInscrever]) ? 'escolhida' : 'livre';
            else if (/sem vagas/i.test(textoDe(brutas[iInscrever]))) estado = 'sem-vagas';
            if (!estado) { avisos.push({ campo: 'estado', motivo: 'estado-desconhecido', turma: codigo }); continue; }
            turmas.push({ codigo, tipo: tipoNaPagina(codigo, interior), id, aulas: iAulas >= 0 ? inteiro(textoDe(brutas[iAulas])) : null, vagas, estado });
        }
    }
    if (!turmas.length && !avisos.length) avisos.push({ campo: 'pagina', motivo: 'sem-tabela' });
    return { turmas, avisos };
}

/**
 * R562 (D491): o site diz que os horários da UC ainda não estão disponíveis? Só com esta frase é que uma página sem turmas é «por publicar»;
 * sem ela, a página não foi reconhecida. @param {unknown} html
 */
const horariosPorPublicar = html => typeof html === 'string' && /hor[áa]rios das aulas desta unidade curricular ainda n[ãa]o se encontram dispon[íi]veis/i.test(textoDe(html));

module.exports = { tipoDaMarca, lerTurmasDaPagina, horariosPorPublicar };
