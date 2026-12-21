// R530: o email de boas-vindas de um tester aprovado, que o painel /dev abre como rascunho no programa de email do dono (até à R529
// era o `npm run testers -- aprovar`). Sem chaves: o tester instala com o comando público do canal e liga o computador com um código.
const SITE = 'https://rodrigonascimento.dev';

/** O link mailto: com o assunto e o texto. @param {string} email @param {string[]} canais */
export function emailDeBoasVindas(email, canais) {
    const nightly = canais.includes('nightly');
    const comando = `curl -fsSL ${SITE}/beta/instalar.sh | bash${nightly ? ' -s -- --canal nightly' : ''}`;
    const assunto = 'O teu acesso à beta do sniper';
    const corpo = [
        'Olá,',
        '',
        `O teu acesso à beta do sniper foi aprovado${nightly ? ', com as nightlies (uma versão por noite, do código mais recente)' : ''}.`,
        '',
        'Para instalar, abre o Terminal (macOS ou Linux) e cola:',
        '',
        comando,
        '',
        `O instalador mostra-te um código e abre ${SITE}/ligar: entra na tua conta, confirma o código, e o computador fica ligado. Não há chaves para copiar nem guardar.`,
        '',
        'A seguir:',
        '- Para passares à versão mais recente: sniper atualizar.',
        '- Para ligar outro computador: sniper entrar.',
        '- Se algo correr mal: sniper enviar-diagnostico. Mostra-te o que vai enviar, sem os teus dados; responde a este email com o código que te der e com o que aconteceu.',
        `- O guia dos testers, com tudo isto e mais: ${SITE}/testers/guia`,
        '',
        'Obrigado por testares!'
    ].join('\n');
    return `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
}
