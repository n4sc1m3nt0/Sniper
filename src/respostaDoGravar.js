'use strict';
/**
 * Ronda 361: o que fazer com a resposta do servidor depois de «Gravar». Estava escrito duas vezes em
 * `inscrever.js` (UC com `opcoes` e UC com `perfis`); aqui é puro (sem browser nem estado) e só decide.
 * Quem chama continua a registar a recusa, a fazer o log e a devolver o resultado.
 */

const MOTIVO_SESSAO_EXPIRADA = 'a sessão expirou ao gravar; novo login, e a lista confere-se antes de repetir';
const MOTIVO_CONFLITO_HORARIO = 'o servidor recusou a gravação por conflito de horário; esta UC ficou parada para verificação';
const MOTIVO_VAGA_VARIAS_TURMAS = 'o servidor recusou a gravação por falta de vaga, mas o formulário enviou várias turmas e não identificou qual falhou; não há combinações às cegas';
const MOTIVO_VAGA_REPETIR = 'o servidor recusou as turmas por falta de vaga; nova leitura da lista e da página, para escolher entre as que ainda têm';
/** R546: com várias turmas de uma vez, as recusas por falta de vaga que se aceitam antes de parar a UC (regra 4: nunca em ciclo no «Gravar»). */
const MAX_RECUSAS_COM_VARIAS = 3;

/**
 * @param {string | null | undefined} categoria categoria da resposta (`categoriaDaResposta`)
 * @param {{ varias: boolean, recusas?: number }} opcoes `varias`: o formulário enviou mais do que uma turma (rota dos `perfis`); `recusas`: as que esta UC já levou por falta de vaga
 * @returns {{ acao: 'seguir' } | { acao: 'proxima-opcao' } | { acao: 'incerta', motivo: string } | { acao: 'repetir', motivo: string } | { acao: 'parar', motivo: string }}
 *   `seguir`: não houve recusa, vai-se confirmar; `proxima-opcao`: vaga esgotada com uma só turma, tenta-se
 *   a seguinte; `parar`: a UC pára com este motivo (a recusa fica registada por quem chama).
 *   R546 (D472): `incerta`: não se sabe se gravou; entra-se outra vez e a lista decide; `repetir`: volta-se a ler a lista e a página, que já mostra a turma cheia.
 *   Um conflito de horário com uma só turma passa à opção seguinte: não se repete a que chocou.
 */
function decidirRespostaDoGravar(categoria, { varias, recusas = 0 }) {
    if (categoria === 'sessao_expirada') return { acao: 'incerta', motivo: MOTIVO_SESSAO_EXPIRADA };
    if (categoria === 'conflito_horario') return varias ? { acao: 'parar', motivo: MOTIVO_CONFLITO_HORARIO } : { acao: 'proxima-opcao' };
    if (categoria === 'vaga_esgotada') {
        if (!varias) return { acao: 'proxima-opcao' };
        return recusas + 1 < MAX_RECUSAS_COM_VARIAS ? { acao: 'repetir', motivo: MOTIVO_VAGA_REPETIR } : { acao: 'parar', motivo: MOTIVO_VAGA_VARIAS_TURMAS };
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

module.exports = { decidirRespostaDoGravar, linhaDaRespostaDoServidor, MOTIVO_SESSAO_EXPIRADA, MOTIVO_CONFLITO_HORARIO, MOTIVO_VAGA_VARIAS_TURMAS };
