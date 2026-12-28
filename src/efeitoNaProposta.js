'use strict';
/**
 * R566 (D498): o que uma mudança no site faz à proposta guardada. Quando a turma escolhida muda de horário ou desaparece, diz se as outras
 * escolhas continuam a caber ao lado dela e, se não, que alternativa do `config.json` ainda serve (existe, tem vagas e não se sobrepõe).
 *
 * Puro, e falha fechado: sem as aulas de uma das turmas escolhidas não afirma que está tudo bem; manda confirmar. Só usa códigos, nunca nomes (D256).
 */
const { conflitos } = require('./horarios');

const CONFIRMAR = 'Não foi possível confirmar se há sobreposições; corre o iA para rever a proposta';

/** @typedef {{ nome: string, opcoes: string[] }} Lista uma lista de opções do config: uma por cadeira ou, com `perfis`, uma por tipo de aula */

/** @param {any} config @returns {Lista[]} */
const listasDoConfig = config => (Array.isArray(config?.unidadesCurriculares) ? config.unidadesCurriculares : []).flatMap((/** @type {any} */ c) =>
    (c?.perfis && typeof c.perfis === 'object' ? Object.values(c.perfis) : [c?.opcoes])
        .map(l => ({ nome: c?.nome, opcoes: (Array.isArray(l) ? l : [l]).filter(x => typeof x === 'string' && x !== '') }))
        .filter(l => l.opcoes.length));

/** @param {any} retrato @param {string} nome @param {string} codigo */
function turmaDe(retrato, nome, codigo) {
    const uc = (Array.isArray(retrato?.ucs) ? retrato.ucs : []).find((/** @type {any} */ u) => u?.nome === nome);
    const turma = (uc?.turmas ?? []).find((/** @type {any} */ t) => t?.codigo === codigo);
    return turma ? { ...turma, texto: `UC ${uc.codigo} ${codigo}` } : null;
}
const comAulas = (/** @type {any} */ t) => Array.isArray(t?.eventos) && t.eventos.length > 0;
const chocam = (/** @type {any} */ a, /** @type {any} */ b) => comAulas(a) && comAulas(b) && conflitos(a.eventos, b.eventos).length > 0;

/**
 * A frase a juntar ao aviso, ou `null` se o alerta não mexe na proposta.
 * @param {{ alerta: { nome: string, turma?: string, motivo: string }, config: any, retrato: any, retratoAnterior: any }} entrada @returns {string | null}
 */
function efeitoNaProposta({ alerta, config, retrato, retratoAnterior }) {
    const { nome, turma: codigo, motivo } = alerta;
    if (!codigo || (motivo !== 'escolhida-mudou-horario' && motivo !== 'escolhida-desapareceu')) return null;
    const listas = listasDoConfig(config);
    const minha = listas.find(l => l.nome === nome && l.opcoes[0] === codigo);
    if (!minha) return null;
    // De cada outra lista, a turma em que já há inscrição ou, sem ela, a primeira. Uma que já não exista tem o seu próprio aviso.
    const outras = listas.filter(l => l !== minha).flatMap(l => {
        const turmas = l.opcoes.map(o => turmaDe(retrato, l.nome, o));
        const escolhida = turmas.find(t => t?.estado === 'escolhida') ?? turmas[0];
        return escolhida ? [{ ...escolhida, antes: turmaDe(retratoAnterior, l.nome, escolhida.codigo) }] : [];
    });
    const alternativa = minha.opcoes.slice(1).find(o => {
        const t = turmaDe(retrato, nome, o);
        return comAulas(t) && t?.estado !== 'sem-vagas' && t?.vagas !== 0 && outras.every(x => comAulas(x) && !chocam(t, x));
    });
    const saida = alternativa ? `Alternativa sem sobreposição: ${alternativa}; corre o iA para atualizar a proposta` : 'Nenhuma alternativa da configuração serve; corre o iA para obter uma proposta nova';
    if (motivo === 'escolhida-desapareceu') return saida;

    const agora = turmaDe(retrato, nome, codigo);
    const antes = turmaDe(retratoAnterior, nome, codigo);
    const chocamAgora = outras.filter(x => chocam(agora, x));
    const novas = chocamAgora.filter(x => !chocam(antes, x.antes));
    if (novas.length) return `Passa a sobrepor-se a ${novas.map(x => x.texto).join(' e ')}. ${saida}`;
    if (!comAulas(agora) || outras.some(x => !comAulas(x))) return CONFIRMAR;
    return chocamAgora.length ? 'As sobreposições são as mesmas de antes; corre o iA para rever as alternativas' : 'A proposta continua sem sobreposições; corre o iA para rever as alternativas';
}

module.exports = { efeitoNaProposta };
