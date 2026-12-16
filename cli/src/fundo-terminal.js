// Fundo do separador no Terminal.app (R149, D170): a margem interior da janela leva a cor de fundo do separador e uma app não a
// pinta por escapes. No macOS e só no Terminal.app, a CLI põe o fundo do NOSSO separador (achado pelo tty, não «o da frente»)
// igual ao do ecrã e repõe a cor original à saída. Sem ter lido a cor original não escreve nada, e nenhuma falha chega à CLI.
import { spawnSync } from 'node:child_process';
import { ASPETO } from './aspeto.js';

const TEMPO_MAXIMO_MS = 3000;

/** «#141416» → [5140, 5140, 5654] (exemplo): o AppleScript quer 16 bits por canal (cada byte × 257). */
export function corDe16Bits(hex) {
    return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) * 257);
}

const GAMA_DO_TERMINAL = 1.8; // o `background color` do Terminal.app lê-se no perfil Generic RGB (gama 1,8); o ecrã mostra-se em sRGB
const decodificarSrgb = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * D186 (R185): o valor de 16 bits que o AppleScript tem de receber para a margem se VER com a cor sRGB `hex` (a mesma que os escapes de 24 bits pintam).
 * O dono mediu, em sRGB, 26 26 29 na margem com o `#141416` «cru» (e 20 20 22 nas células): é o que a gama 1,8 dá; ver `cli/test/fundo-terminal.test.js`.
 */
export function corParaOTerminal(hex) {
    return [1, 3, 5].map(i => Math.round(65535 * decodificarSrgb(parseInt(hex.slice(i, i + 2), 16) / 255) ** (1 / GAMA_DO_TERMINAL)));
}

/** O tty entra num script: só se aceita /dev/ttysNNN (nada de aspas, espaços ou ponto e vírgula). */
export function ttyValido(tty) {
    return typeof tty === 'string' && /^\/dev\/ttys\d+$/.test(tty);
}

const procurar = (tty, corpo) => [
    'tell application "Terminal"',
    'repeat with w in windows',
    'repeat with t in tabs of w',
    `if tty of t is "${tty}" then ${corpo}`,
    'end repeat',
    'end repeat',
    'end tell'
];

const scriptDeLeitura = tty => procurar(tty, 'return background color of t');
const scriptDeEscrita = (tty, [r, g, b]) => procurar(tty, `set background color of t to {${r}, ${g}, ${b}}`);
const argumentosDe = linhas => linhas.flatMap(l => ['-e', l]);

function lerCor(texto) {
    const numeros = String(texto).trim().split(/\s*,\s*/).map(Number);
    return numeros.length === 3 && numeros.every(n => Number.isInteger(n) && n >= 0 && n <= 65535) ? numeros : null;
}

/** Corre um processo com tempo máximo; `herdarStdin` só para o `tty`, que precisa do terminal. */
export function executarProcesso(comando, args, { herdarStdin = false } = {}) {
    const r = spawnSync(comando, args, { encoding: 'utf8', timeout: TEMPO_MAXIMO_MS, stdio: [herdarStdin ? 'inherit' : 'ignore', 'pipe', 'ignore'] });
    return { status: r.status, stdout: r.stdout ?? '' };
}

/**
 * O tty do nosso separador. Primeiro o `tty` (o stdin); se não der um /dev/ttysNNN, o terminal controlador pelo `ps` (R496): o instalar.sh
 * abre a CLI com `npm run cli < /dev/tty`, e aí o `tty` responde «/dev/tty». Devolve `null` se nenhum dos dois servir.
 */
function ttyDoSeparador(executar) {
    const tty = executar('tty', [], { herdarStdin: true });
    const nome = String(tty.stdout).trim();
    if (tty.status === 0 && ttyValido(nome)) return nome;
    const ps = executar('ps', ['-o', 'tty=', '-p', String(process.pid)]);
    const doPs = `/dev/${String(ps.stdout).trim()}`;
    return ps.status === 0 && ttyValido(doPs) ? doPs : null;
}

/**
 * Devolve `{ repor }` se mudou o fundo do separador, ou `null` se não fez nada (outro terminal, outro sistema, ou algo não se
 * pôde ler). `repor()` é idempotente e nunca lança.
 */
export function ligarFundoDoTerminal({ env = process.env, plataforma = process.platform, executar = executarProcesso, fundo = ASPETO.fundo } = {}) {
    if (plataforma !== 'darwin' || env.TERM_PROGRAM !== 'Apple_Terminal') return null;
    try {
        const nome = ttyDoSeparador(executar);
        if (!nome) return null;
        const leitura = executar('osascript', argumentosDe(scriptDeLeitura(nome)));
        const original = leitura.status === 0 ? lerCor(leitura.stdout) : null;
        if (!original) return null; // sem a cor original não há como repor: não se muda nada
        const escrita = executar('osascript', argumentosDe(scriptDeEscrita(nome, corParaOTerminal(fundo))));
        if (escrita.status !== 0) return null;
        let reposto = false;
        return {
            repor() {
                if (reposto) return;
                reposto = true;
                try { executar('osascript', argumentosDe(scriptDeEscrita(nome, original))); } catch { /* o separador fica como está; não há mais nada a fazer */ }
            }
        };
    } catch {
        return null;
    }
}
