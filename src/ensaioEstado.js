/**
 * Lógica pura do `ensaio` (sem browser): o que fazer com a turma alvo de uma UC e como
 * resumir o resultado. A turma em que o dono já está inscrito vem `[desativada] [marcada]`;
 * o ensaio nunca lhe toca, por isso não a pode ensaiar, mas isso não é uma falha (A4, D73).
 */

/**
 * @typedef {{ texto: string, desativada: boolean, marcada: boolean }} LinhaEnsaio
 * @typedef {'ativa' | 'ja-inscrito' | 'bloqueada' | 'ausente'} EstadoAlvo
 */

/**
 * R565: a linha começa pelo código inteiro, com ou sem a nota de rodapé colada («PL11)» é a PL1 com a nota 1): «PL1.2» não é a «PL1», nem «T/TP1» a «T».
 * @param {string} texto @param {string} codigo
 */
function linhaEDaTurma(texto, codigo) {
    return new RegExp(`^\\s*${codigo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\d{1,2}\\))?(?=\\s|$)`, 'i').test(texto);
}

/**
 * @param {LinhaEnsaio[]} linhas linhas com checkbox da tabela da turma alvo
 * @param {string} codigoTurmaAlvo
 * @returns {EstadoAlvo}
 */
function estadoDaTurmaAlvo(linhas, codigoTurmaAlvo) {
    const alvo = linhas.find(l => linhaEDaTurma(l.texto, codigoTurmaAlvo));
    if (!alvo) return 'ausente';
    if (!alvo.desativada) return 'ativa';
    return alvo.marcada ? 'ja-inscrito' : 'bloqueada';
}

/**
 * @param {EstadoAlvo} estadoAlvo
 * @param {boolean} voltouBem
 * @returns {{ estado: 'ok' | 'ja-inscrito' | 'falhou', ok: boolean, motivo: string }}
 */
function resultadoDaUc(estadoAlvo, voltouBem) {
    if (estadoAlvo === 'ausente') return { estado: 'falhou', ok: false, motivo: 'turma alvo não encontrada' };
    if (estadoAlvo === 'bloqueada') return { estado: 'falhou', ok: false, motivo: 'turma alvo desativada e não marcada' };
    if (!voltouBem) return { estado: 'falhou', ok: false, motivo: 'falha ao voltar à lista' };
    if (estadoAlvo === 'ja-inscrito') return { estado: 'ja-inscrito', ok: false, motivo: 'já inscrito nesta turma; não ensaiada' };
    return { estado: 'ok', ok: true, motivo: 'tudo ok' };
}

module.exports = { linhaEDaTurma, estadoDaTurmaAlvo, resultadoDaUc };
