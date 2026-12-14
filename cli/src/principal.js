// Ponto de arranque da CLI guiada: `npm run cli` (na raiz) ou `npm start` (em cli/).
// A profundidade de cor escolhe-se antes de carregar o Ink: o chalk lê FORCE_COLOR ao carregar (D119).
import { pathToFileURL } from 'node:url';
import { APP_VERSION } from '../../version.mjs';
import { opcoesDeCor, profundidadeDeCor, valorDeForcarCor } from './tema.js';
import { fixarRaizDoProjeto } from './raiz-do-projeto.js';
import { carregarEntrada } from './carregar-entrada.js';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    let argv = process.argv.slice(2);
    try { argv = fixarRaizDoProjeto({ argv }); } catch { // C2: sem a raiz do projeto a CLI não sabe onde estão o `.env` nem o registo
        process.stderr.write('Não consegui entrar na pasta do projeto: a CLI não arranca fora dela.\n');
        process.exit(1);
    }
    const profundidade = profundidadeDeCor({ env: process.env, ...opcoesDeCor(argv) });
    process.env.FORCE_COLOR = valorDeForcarCor(profundidade);
    const executar = await carregarEntrada(); // Beta A1: sem as dependências, explica e sai com 1
    process.exitCode = executar ? await executar({ argv, versao: APP_VERSION }) : 1;
}
