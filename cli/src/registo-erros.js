// R522: o registo de erros da CLI. Quando um processo filho (o iA, o ensaio, as configurações) acaba mal, a hora, o script, o fim e as
// últimas linhas que ele escreveu vão para o `cli.log` da pasta da instalação. Fica só na máquina (o `.gitignore` cobre `*.log`); o
// `sniper enviar-diagnostico` leva-o, já sem o nome, o número, os emails e os caminhos da casa, e só depois de o tester dizer que sim.
import { appendFileSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const NOME = 'cli.log';
export const MAX_BYTES = 200_000;
const MAX_LINHAS = 80;

/** @param {{ codigo?: number | null, sinal?: string | null, erro?: string }} fim */
function comoAcabou(fim) {
    if (fim.erro === 'nao-arrancou') return 'não arrancou';
    if (fim.erro) return `erro ${fim.erro}`;
    if (fim.sinal) return `parado pelo sinal ${fim.sinal}`;
    return `acabou com o código ${fim.codigo}`;
}

/** Um processo acabou mal? (sem código nem sinal, ou com código 0, não) @param {{ codigo?: number | null, sinal?: string | null, erro?: string }} fim */
export function acabouMal(fim) {
    return Boolean(fim.erro || fim.sinal || (typeof fim.codigo === 'number' && fim.codigo !== 0));
}

/**
 * Junta a falha ao registo. Nunca lança: um registo que não se escreve não pode deitar a CLI abaixo.
 * @param {{ cwd: string, script: string, argumentos: string[], fim: { codigo?: number | null, sinal?: string | null, erro?: string }, linhas: string[], agora?: Date }} p
 */
export function registarFalha({ cwd, script, argumentos, fim, linhas, agora = new Date() }) {
    try {
        const cabeca = `[${agora.toISOString()}] ${[basename(script), ...argumentos].join(' ')}: ${comoAcabou(fim)}`;
        const texto = `${cabeca}\n${linhas.slice(-MAX_LINHAS).map(l => `  ${l}`).join('\n')}${linhas.length ? '\n' : ''}`;
        const caminho = join(cwd, NOME);
        appendFileSync(caminho, texto);
        if (statSync(caminho).size > MAX_BYTES) { // fica o fim, a começar numa linha inteira
            const resto = readFileSync(caminho, 'utf8').slice(-MAX_BYTES);
            writeFileSync(caminho, resto.slice(resto.indexOf('\n') + 1));
        }
    } catch { /* sem registo, a CLI continua */ }
}
