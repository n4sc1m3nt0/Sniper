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

/** R591 (D525): uma janela sem separadores (as Definições do Terminal, por exemplo) dava erro e parava o script; cada janela tem o seu `try`, e o script acaba no nosso separador. */
const procurar = (tty, corpo) => [
    'tell application "Terminal"',
    'repeat with w in windows',
    'try',
    'repeat with t in tabs of w',
    `if tty of t is "${tty}" and busy of t then`, // um separador já terminado guarda o nome do tty, que o macOS volta a dar a outro
    ...corpo,
    'end if',
    'end repeat',
    'end try',
    'end repeat',
    'end tell'
];

const emLista = cor => `{${cor.join(', ')}}`;
/** A cor do separador e, a seguir, a do perfil dele. */
const scriptDeLeitura = tty => procurar(tty, ['return (background color of t) & (background color of settings set (name of current settings of t))']);
const scriptDeEscrita = (tty, cor) => procurar(tty, [`set background color of t to ${emLista(cor)}`, 'return']);
const DA_JANELA = ['font name', 'font size', 'number of columns', 'number of rows'];
/**
 * R591 (D525): repõe o perfil do separador, porque o AppleScript não dá a transparência da cor e repor só a cor deixava opaco um perfil translúcido (o «Clear Dark», o de origem no macOS).
 * A letra e o tamanho que o separador tiver ficam. `cor`: a que estava no separador, se não era a do perfil.
 */
const scriptDeReposicao = (tty, cor) => procurar(tty, [
    ...DA_JANELA.map((o, i) => `set a${i} to ${o} of t`),
    'set current settings of t to settings set (name of current settings of t)',
    ...DA_JANELA.map((o, i) => `if ${o} of t is not a${i} then set ${o} of t to a${i}`),
    ...(cor ? [`set background color of t to ${emLista(cor)}`] : []),
    'return'
]);
const argumentosDe = linhas => linhas.flatMap(l => ['-e', l]);

/** As cores lidas: a do separador e a do perfil (`null` se não veio). @returns {{ original: number[], doPerfil: number[] | null } | null} */
function lerCores(texto) {
    const numeros = String(texto).trim().split(/\s*,\s*/).map(Number);
    if (![3, 6].includes(numeros.length) || !numeros.every(n => Number.isInteger(n) && n >= 0 && n <= 65535)) return null;
    return { original: numeros.slice(0, 3), doPerfil: numeros.length === 6 ? numeros.slice(3) : null };
}
const iguais = (a, b) => Boolean(b) && a.every((v, i) => Math.abs(v - b[i]) <= 1);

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
 * Devolve `{ repor }` se tentou mudar o fundo do separador, ou `null` se não fez nada (outro terminal, outro sistema, ou algo não se
 * pôde ler). `repor()` é idempotente e nunca lança.
 */
export function ligarFundoDoTerminal({ env = process.env, plataforma = process.platform, executar = executarProcesso, fundo = ASPETO.fundo } = {}) {
    if (plataforma !== 'darwin' || env.TERM_PROGRAM !== 'Apple_Terminal') return null;
    try {
        const nome = ttyDoSeparador(executar);
        if (!nome) return null;
        const leitura = executar('osascript', argumentosDe(scriptDeLeitura(nome)));
        const cores = leitura.status === 0 ? lerCores(leitura.stdout) : null;
        if (!cores) return null; // sem a cor original não há como repor: não se muda nada
        const nossa = corParaOTerminal(fundo), { original, doPerfil } = cores;
        const aMao = iguais(original, doPerfil) || iguais(original, nossa) ? null : original; // a nossa cor só lá está se uma sessão anterior foi interrompida
        try { executar('osascript', argumentosDe(scriptDeEscrita(nome, nossa))); } catch { /* pode ter chegado a pintar: repõe-se na mesma */ }
        let reposto = false;
        return {
            repor() {
                if (reposto) return;
                reposto = true;
                try { executar('osascript', argumentosDe(scriptDeReposicao(nome, aMao))); } catch { /* o separador fica como está; não há mais nada a fazer */ }
            }
        };
    } catch {
        return null;
    }
}
