// O site do Sniper (R499, D415 a D418): Astro com saída estática, servida pelo Worker de rodrigonascimento.dev (`wrangler.json`).
// Nada embutido no HTML: os estilos e os scripts vão em ficheiros próprios, para a CSP poder recusar o que é inline.
import { defineConfig } from 'astro/config';
import { noBrowser } from './no-browser.mjs';

export default defineConfig({
    site: 'https://rodrigonascimento.dev',
    output: 'static',
    trailingSlash: 'never',
    build: { format: 'file', inlineStylesheets: 'never', assets: 'a' },
    vite: { build: { assetsInlineLimit: 0 }, plugins: [noBrowser()] },
    devToolbar: { enabled: false }
});
