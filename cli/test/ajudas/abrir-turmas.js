// R325 (U15b, D308): a tecla `t` deixou de abrir as turmas; abrem-se pelas Configurações (`c`, três vezes ↓ até à linha Turmas, Enter).
// `premir` é a função do teste que escreve uma tecla e espera; o App do teste tem de levar `PROPS_DAS_CONFIGURACOES` (as Configurações só existem com o fluxo das credenciais).
export const BAIXO = '\u001B[B';
export const PROPS_DAS_CONFIGURACOES = Object.freeze({ escreverCredenciais: () => {}, relerCredenciais: () => ({ existe: true, utilizador: true, palavraPasse: true }) });
export async function abrirTurmas(premir) {
    await premir('c');
    for (let i = 0; i < 3; i++) await premir(BAIXO);
    await premir('\r');
}
/** A Automação é a quinta linha das Configurações (R325, U15b). */
export async function abrirAutomacao(premir) {
    await premir('c');
    for (let i = 0; i < 4; i++) await premir(BAIXO);
    await premir('\r');
}
