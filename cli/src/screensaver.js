// R584 (D519), R591 (D525): quando o screensaver pode abrir. O que ele mostra está em `luzes.js`: só as cores e as luzes da CLI.
/** A dez minutos da hora H, ou menos: o ecrã mostra tudo, sem demora. @param {any} estado */
function pertoDaHoraH(estado) {
    const conta = /^T-(\d+):(\d{2}):(\d{2})$/.exec(estado.contador);
    return Boolean(estado.janela || (conta && Number(conta[1]) * 3600 + Number(conta[2]) * 60 + Number(conta[3]) <= 600));
}
/** Uma inscrição a correr. @param {any} estado */
const aInscrever = estado => Boolean(estado.painel?.aoVivo?.ativo && estado.painel.aoVivo.origem === 'inscrever');
/** Quando a sequência de arranque (R586) não corre. @param {any} estado */
export const semArranque = estado => pertoDaHoraH(estado) || aInscrever(estado);

/** Porque não pode abrir (ou tem de fechar), numa frase; `null` se pode. @param {any} estado o que o sniper mostra agora @param {{ semMovimento?: boolean, semCor?: boolean, deExemplo?: boolean }} [opcoes] */
export function motivoParaNaoAbrir(estado, { semMovimento = false, semCor = process.env.FORCE_COLOR === '0', deExemplo = false } = {}) {
    const NAO = 'O screensaver está indisponível';
    if (semMovimento) return `${NAO} com o movimento desligado (--no-motion).`;
    if (semCor) return `${NAO} num terminal sem cores.`;
    if (deExemplo) return null; // sem conta, o que está à vista é a demonstração: não há hora H nem avisos
    if (pertoDaHoraH(estado)) return `${NAO} perto da hora H.`;
    if (aInscrever(estado)) return `${NAO} durante uma inscrição.`;
    return ['aviso', 'vermelho'].includes(estado.selo?.tom) ? `${NAO} com um aviso por resolver: ${estado.titulo}.` : null;
}
