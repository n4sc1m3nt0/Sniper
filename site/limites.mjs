// R543 (D468): os limites de pedidos do Worker, com o Rate Limiting da Cloudflare. A chave (o endereço de quem pede, ou a conta) só serve
// para contar durante um minuto: não se guarda nem se escreve em lado nenhum. Se o limitador faltar ou falhar, o pedido passa: um limite
// avariado não pode impedir ninguém de ligar o computador na véspera da abertura.

/** @param {any} limitador a ligação do wrangler.json @param {string} chave */
export async function dentroDoLimite(limitador, chave) {
    if (!limitador) return true;
    try { return (await limitador.limit({ key: chave })).success !== false; } catch { return true; }
}

/** O endereço de quem pede. @param {Request} pedido */
export const enderecoDe = pedido => pedido.headers.get('cf-connecting-ip') || 'desconhecido';
