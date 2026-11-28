// Ponto de arranque da CLI guiada: `npm run cli` (na raiz) ou `npm start` (em cli/).
import { pathToFileURL } from 'node:url';
import { executar } from './entrada.js';
import { APP_VERSION } from '../../version.mjs';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    process.exitCode = await executar({ argv: process.argv.slice(2), versao: APP_VERSION });
}
