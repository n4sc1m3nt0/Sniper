// Ponto de arranque da CLI guiada: `npm run cli` (na raiz) ou `npm start` (em cli/).
// A profundidade de cor escolhe-se antes de carregar o Ink: o chalk lê FORCE_COLOR ao carregar (D119).
import { pathToFileURL } from 'node:url';
import { APP_VERSION } from '../../version.mjs';
import { opcoesDeCor, profundidadeDeCor, valorDeForcarCor } from './tema.js';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const argv = process.argv.slice(2);
    const profundidade = profundidadeDeCor({ env: process.env, ...opcoesDeCor(argv) });
    process.env.FORCE_COLOR = valorDeForcarCor(profundidade);
    const { executar } = await import('./entrada.js');
    process.exitCode = await executar({ argv, versao: APP_VERSION });
}
