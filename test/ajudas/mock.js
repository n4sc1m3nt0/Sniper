'use strict';
// R488 (D408): arrancar o mock nos testes. Antes, cada teste escolhia uma porta (às vezes ao acaso, a colidir com outro ficheiro em paralelo)
// e tentava ligar durante 2 a 5 s; se o mock demorasse mais (a primeira corrida depois de um `npm ci`, com o Mac ocupado), a espera acabava
// calada e o teste corria sem servidor. Aqui a porta é a que o sistema dá (`MOCK_PORT=0`, salvo se o teste pedir uma), a espera é pela linha
// em que o mock diz que está à escuta, e um mock que sai ou fica calado dá um erro com o que ele escreveu.
const path = require('node:path');
const { spawn } = require('node:child_process');

const SERVIDOR = path.join(__dirname, '..', '..', 'mock', 'servidor.js');
const PRONTO = /\[mock\] A correr em http:\/\/localhost:(\d+)/;

/**
 * @param {{ env?: NodeJS.ProcessEnv, cwd?: string, porta?: number, prazoMs?: number }} [opcoes] `env` é o ambiente todo do mock (o
 *   `MOCK_PORT` põe-se aqui); `porta` 0 (por omissão) deixa o sistema escolher
 * @returns {Promise<{ mock: import('node:child_process').ChildProcess, porta: number, base: string, saida: () => string }>}
 */
function arrancarMock({ env = process.env, cwd, porta = 0, prazoMs = 30000 } = {}) {
    const mock = spawn(process.execPath, [SERVIDOR], { cwd, env: { ...env, MOCK_PORT: String(porta) }, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    /** @type {(d: Buffer) => void} */
    const juntar = d => { saida += d; };
    /** @type {any} */ (mock.stdout).on('data', juntar);
    /** @type {any} */ (mock.stderr).on('data', juntar);
    return new Promise((resolve, reject) => {
        const fim = (/** @type {Error | null} */ erro, /** @type {number} */ portaReal = 0) => {
            clearTimeout(relogio);
            clearInterval(vigia);
            mock.off('exit', saiu);
            if (erro) { mock.kill(); reject(erro); } else resolve({ mock, porta: portaReal, base: `http://127.0.0.1:${portaReal}`, saida: () => saida });
        };
        const saiu = (/** @type {number | null} */ codigo) => fim(new Error(`o mock saiu antes de estar à escuta (código ${codigo}):\n${saida}`));
        const relogio = setTimeout(() => fim(new Error(`o mock não ficou à escuta em ${Math.round(prazoMs / 1000)} s:\n${saida}`)), prazoMs);
        const vigia = setInterval(() => { const m = PRONTO.exec(saida); if (m) fim(null, Number(m[1])); }, 20);
        mock.once('exit', saiu);
    });
}

module.exports = { arrancarMock };
