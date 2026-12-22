// R538 (o dono: «quero que o sniper verifique se existem novas atualizações e que atualize sozinho»): ao abrir, antes de desenhar o ecrã,
// o sniper vê se há uma versão nova e instala-a pelo mesmo `scripts/atualizar.js` do «sniper atualizar», com as recusas todas dele (perto
// da hora H, a conta em uso, o agendador a correr fora da automação). Depois abre-se a versão nova.
// Faz-se antes de o ecrã abrir, e não por trás: os dados do dono copiam-se nessa altura, e o que se mudasse durante a cópia perdia-se.
// Nunca impede de abrir: sem rede, com um erro ou com Ctrl+C, abre-se a versão que já cá está, e a mesma versão só se volta a tentar uma
// hora depois. `SNIPER_SEM_ATUALIZAR_SOZINHO=1` deixa só o aviso no rodapé; `SNIPER_SEM_VERIFICAR_VERSAO=1` desliga também o aviso.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { procurarVersaoNova } from './versao-nova.js';

/** Quanto se espera pelo site ao abrir: sem rede, o ecrã não pode ficar à espera. */
const TEMPO_AO_ABRIR_MS = 1500;
const ESPERA_DEPOIS_DE_FALHAR_MS = 3600_000;

/** @param {string} casa */
const ficheiroDaFalha = casa => join(casa, '.config', 'sniper', 'atualizacao-falhada.json');

/** @param {string} casa @param {string} versao @param {number} agora */
function falhouHaPouco(casa, versao, agora) {
    try {
        const f = JSON.parse(readFileSync(ficheiroDaFalha(casa), 'utf8'));
        const passou = agora - f.em;
        return f.versao === versao && passou >= 0 && passou < ESPERA_DEPOIS_DE_FALHAR_MS;
    } catch { return false; }
}

/** @param {string} casa @param {string} versao @param {number} agora */
function guardarFalha(casa, versao, agora) {
    try {
        mkdirSync(join(casa, '.config', 'sniper'), { recursive: true, mode: 0o700 });
        writeFileSync(ficheiroDaFalha(casa), `${JSON.stringify({ versao, em: agora })}\n`, { mode: 0o600 });
    } catch { /* tenta-se outra vez na próxima abertura */ }
}

/**
 * Instala a versão nova, se houver; devolve a pasta dela, ou `null` para abrir esta. Nunca lança.
 * @param {{ atual: string, raiz: string, stdout: { write(t: string): any }, env?: Record<string, string | undefined>, casa?: string, agora?: () => number,
 *   sinais?: { on(s: string, f: () => void): any, removeListener(s: string, f: () => void): any }, correr?: typeof spawnSync, temporario?: string,
 *   procurar?: (p: { atual: string, raiz: string, env: Record<string, string | undefined>, casa: string, tempoMs: number }) => Promise<string | null> }} p
 * @returns {Promise<string | null>}
 */
export async function atualizarAoAbrir({ atual, raiz, stdout, env = process.env, casa = homedir(), agora = Date.now, sinais = process, correr = spawnSync, temporario = tmpdir(), procurar = procurarVersaoNova }) {
    if (env.SNIPER_SEM_ATUALIZAR_SOZINHO === '1' || existsSync(join(raiz, '.git'))) return null; // uma cópia do git atualiza-se com o git
    const ficheiroDaPasta = join(temporario, `sniper-nova-pasta-${process.pid}-${agora()}`);
    const ignorar = () => {}; // o Ctrl+C é da atualização: o sniper, à espera dela, não sai por isso
    try {
        const nova = await procurar({ atual, raiz, env, casa, tempoMs: TEMPO_AO_ABRIR_MS });
        if (!nova || falhouHaPouco(casa, nova, agora())) return null;
        stdout.write(`Saiu o sniper ${nova}. A atualizar... (Ctrl+C para abrir já a versão que tens)\n\n`);
        sinais.on('SIGINT', ignorar);
        let r;
        try {
            r = correr(process.execPath, [join(raiz, 'scripts', 'atualizar.js')], { cwd: raiz, stdio: 'inherit', env: { ...env, SNIPER_NOVA_PASTA_EM: ficheiroDaPasta } });
        } finally {
            sinais.removeListener('SIGINT', ignorar);
        }
        const pasta = r?.status === 0 && existsSync(ficheiroDaPasta) ? readFileSync(ficheiroDaPasta, 'utf8').trim() : '';
        if (pasta && pasta !== raiz && existsSync(join(pasta, 'cli', 'src', 'principal.js'))) return pasta;
        guardarFalha(casa, nova, agora());
        stdout.write('\nFica para depois: abro a versão que já tens.\n');
        return null;
    } catch {
        return null;
    } finally {
        rmSync(ficheiroDaPasta, { force: true });
    }
}
