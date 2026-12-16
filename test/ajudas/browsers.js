'use strict';
// R482 (D403): os testes que correm o bot com outro HOME (uma pasta temporária) perdem a cache por omissão do Playwright, que mora no HOME
// verdadeiro (no Mac, ~/Library/Caches/ms-playwright). Esta é a pasta que o Playwright usaria sem a troca, para a passar ao bot.
const os = require('node:os');
const path = require('node:path');

/**
 * @param {{ env?: NodeJS.ProcessEnv | Record<string, string | undefined>, plataforma?: string, casa?: string }} [opcoes]
 * @returns {string}
 */
function pastaDosBrowsers({ env = process.env, plataforma = process.platform, casa = os.homedir() } = {}) {
    if (env.PLAYWRIGHT_BROWSERS_PATH) return env.PLAYWRIGHT_BROWSERS_PATH;
    if (plataforma === 'darwin') return path.join(casa, 'Library', 'Caches', 'ms-playwright');
    if (plataforma === 'win32') return path.join(env.LOCALAPPDATA || path.join(casa, 'AppData', 'Local'), 'ms-playwright');
    return path.join(env.XDG_CACHE_HOME || path.join(casa, '.cache'), 'ms-playwright');
}

/**
 * R494: os testes que correm o bot contra o mock perguntam isto e, numa máquina sem o Chromium do Playwright, saltam-se em vez de falhar
 * (como os outros testes do browser). O CI instala-o (D412), por isso lá, como no Mac, correm sempre.
 * @returns {boolean}
 */
function chromiumInstalado() {
    try {
        return require('node:fs').existsSync(require('playwright').chromium.executablePath());
    } catch (_) {
        return false;
    }
}

const SEM_CHROMIUM = 'o Chromium do Playwright não está instalado (npx playwright install chromium)';

module.exports = { pastaDosBrowsers, chromiumInstalado, SEM_CHROMIUM };
