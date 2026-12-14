// R486 (D406): o comando que abre o Sniper, para os textos da CLI. O instalador cria o `sniper` (R484, D405);
// no Windows não há o comando (scripts/instalar-comando.js), e abre-se com `npm run cli` na pasta do projeto.

/** @param {string} [plataforma] */
export function comandoParaAbrir(plataforma = process.platform) {
    return plataforma === 'win32' ? 'npm run cli' : 'sniper';
}
