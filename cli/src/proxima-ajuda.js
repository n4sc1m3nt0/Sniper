// A «próxima ajuda» do painel do iA no Estado (R330, U16a, D309): a primeira que as regras acham sobre o que o Estado já sabe. Função pura: só recebe o que
// falta configurar (`porConfigurar`, de `onboarding.js`) e a prontidão que o núcleo leu; não lê o `.env`, o computador nem o site, e não usa modelo
// de linguagem (D198). Nunca diz «tudo em ordem» sem a prontidão toda lida.

/**
 * @param {{ porConfigurar?: { nome: string }[], prontidao?: { nome: string, ok: boolean | null }[], comAutopiloto?: boolean, semTurmas?: boolean }} pedido
 *   `semTurmas` (Beta E1, U4): a configuração ainda não tem nenhuma UC
 * @returns {string}
 */
export function proximaAjuda({ porConfigurar = [], prontidao = [], comAutopiloto = false, semTurmas = false }) {
    const falta = porConfigurar[0];
    if (falta?.nome === 'Conta') return 'Falta a conta: carrega em c para a pôr.';
    if (semTurmas && comAutopiloto) return 'Próximo passo: carrega em i para ler as tuas UCs e propor as turmas.'; // Beta E1 (U4)
    if (falta?.nome === 'Turmas') return comAutopiloto ? 'Há turmas por escolher: carrega em i para as escolher.' : 'Há turmas por escolher: carrega em c e abre as Turmas.'; // R476 (decisão 23)
    const falhada = prontidao.find(p => p.ok === false);
    if (falhada) return `${falhada.nome} precisa de atenção: carrega em d para ver os detalhes.`;
    const lida = prontidao.length > 0 && prontidao.every(p => p.ok === true);
    return `${lida ? 'Tudo em ordem.' : 'Sem avisos por agora.'}${comAutopiloto ? ' Carrega em i para pedir ajuda.' : ''}`;
}

/** R570 (D504): a frase não sugere nada (tudo em ordem, ou sem avisos): o ecrã principal não gasta uma linha com ela. @param {string} frase */
export const semSugestao = frase => /^(?:Tudo em ordem|Sem avisos por agora)\./.test(frase);
