// Ponto de arranque da CLI guiada: `sniper` (o comando da R484), `npm run cli` (na raiz) ou `npm start` (em cli/).
// A profundidade de cor escolhe-se antes de carregar o Ink: o chalk lê FORCE_COLOR ao carregar (D119).
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { APP_VERSION } from '../../version.mjs';
import { opcoesDeCor, profundidadeDeCor, valorDeForcarCor } from './tema.js';
import { fixarRaizDoProjeto } from './raiz-do-projeto.js';
import { carregarEntrada } from './carregar-entrada.js';

/** R482 (D403): compara caminhos reais; por um atalho (o `/tmp` do macOS, uma pasta ligada) o argv não bate com o módulo, e a CLI saía calada. */
function eOPontoDeArranque(argv1) {
    if (!argv1) return false;
    try { return realpathSync(argv1) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
}

if (eOPontoDeArranque(process.argv[1])) {
    let argv = process.argv.slice(2);
    try { argv = fixarRaizDoProjeto({ argv }); } catch { // C2: sem a raiz do projeto a CLI não sabe onde estão o `.env` nem o registo
        process.stderr.write('Não foi possível entrar na pasta do projeto: a CLI não arranca fora dela.\n');
        process.exit(1);
    }
    // R543: fecha os ficheiros do dono que versões antigas deixaram abertos. Nunca impede a CLI de abrir, nem numa instalação incompleta.
    try { (await import('../../scripts/dados-do-dono.js')).default.fecharPermissoes(process.cwd()); } catch { /* fica para a próxima */ }
    const profundidade = profundidadeDeCor({ env: process.env, ...opcoesDeCor(argv) });
    process.env.FORCE_COLOR = valorDeForcarCor(profundidade);
    const executar = await carregarEntrada(); // Beta A1: sem as dependências, explica e sai com 1
    process.exitCode = executar ? await executar({ argv, versao: APP_VERSION }) : 1;
}
