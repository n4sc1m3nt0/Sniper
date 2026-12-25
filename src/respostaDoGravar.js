'use strict';
/**
 * Ronda 361: o que fazer com a resposta do servidor depois de «Gravar». Estava escrito duas vezes em
 * `inscrever.js` (UC com `opcoes` e UC com `perfis`); aqui é puro (sem browser nem estado) e só decide.
 * Quem chama continua a registar a recusa, a fazer o log e a devolver o resultado.
 */

const MOTIVO_SESSAO_EXPIRADA = 'a sessão expirou ao gravar; parei esta UC para renovar a sessão antes de tentar outra turma';
const MOTIVO_CONFLITO_HORARIO = 'o servidor recusou a gravação por conflito de horário; parei esta UC para verificação';
const MOTIVO_VAGA_VARIAS_TURMAS = 'o servidor recusou a gravação por falta de vaga, mas o formulário enviou várias turmas e não identificou qual falhou; não tento combinações às cegas';

/**
 * @param {string | null | undefined} categoria categoria da resposta (`categoriaDaResposta`)
 * @param {{ varias: boolean }} opcoes `varias`: o formulário enviou mais do que uma turma (rota dos `perfis`)
 * @returns {{ acao: 'seguir' } | { acao: 'proxima-opcao' } | { acao: 'parar', motivo: string }}
 *   `seguir`: não houve recusa, vai-se confirmar; `proxima-opcao`: vaga esgotada com uma só turma, tenta-se
 *   a seguinte; `parar`: a UC pára com este motivo (a recusa fica registada por quem chama).
 */
function decidirRespostaDoGravar(categoria, { varias }) {
    if (categoria === 'sessao_expirada') return { acao: 'parar', motivo: MOTIVO_SESSAO_EXPIRADA };
    if (categoria === 'conflito_horario') return { acao: 'parar', motivo: MOTIVO_CONFLITO_HORARIO };
    if (categoria === 'vaga_esgotada') {
        return varias ? { acao: 'parar', motivo: MOTIVO_VAGA_VARIAS_TURMAS } : { acao: 'proxima-opcao' };
    }
    return { acao: 'seguir' };
}

/**
 * A linha de log da resposta do servidor, ou `null` se não houve mensagens nem HTTP 400 ou mais.
 * @param {{ mensagens: string[], status?: number | null }} erro
 * @param {string | null | undefined} categoria
 * @returns {string | null}
 */
function linhaDaRespostaDoServidor(erro, categoria) {
    if (!erro.mensagens.length && !(erro.status && erro.status >= 400)) return null;
    const detalhe = erro.mensagens.join(' | ') || `HTTP ${erro.status}`;
    return `Resposta do servidor após "Gravar" (${categoria}): ${detalhe}`;
}

module.exports = { decidirRespostaDoGravar, linhaDaRespostaDoServidor, MOTIVO_SESSAO_EXPIRADA, MOTIVO_VAGA_VARIAS_TURMAS };
