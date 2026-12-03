// Cores e símbolos da CLI: a profundidade de cor do terminal (a CLI só desenha em 24 bits, D167) e os símbolos do
// texto simples (o resumo ao sair e fora de um terminal interativo). O aspeto do ecrã tático está em `tema-tatico.js`.

const PROFUNDIDADE_DA_OPCAO = Object.freeze({ 24: 24, 256: 8, 16: 4, 0: 0 });
const PROFUNDIDADE_DO_FORCE_COLOR = Object.freeze({ 0: 0, 1: 4, 2: 8, 3: 24 });
const FORCE_COLOR_DA_PROFUNDIDADE = Object.freeze({ 24: '3', 8: '2', 4: '1', 0: '0' });

/**
 * Quantas cores o terminal mostra: 24 (24 bits), 8 (256 cores), 4 (16 cores) ou 0 (nenhuma).
 * Ordem: opção `--cores`, NO_COLOR, FORCE_COLOR, COLORTERM e Windows Terminal, TERM=dumb, Terminal.app, TERM.
 * O Terminal.app (`TERM_PROGRAM=Apple_Terminal`) não anuncia `COLORTERM`, mas desenha 24 bits: conta como 24 (D190, U2).
 * @param {{ env?: Record<string, string | undefined>, cores?: string }} [pedido]
 */
export function profundidadeDeCor({ env = {}, cores } = {}) {
    if (cores !== undefined && Object.hasOwn(PROFUNDIDADE_DA_OPCAO, cores)) return PROFUNDIDADE_DA_OPCAO[cores];
    if (env.NO_COLOR) return 0;
    if (env.FORCE_COLOR !== undefined && Object.hasOwn(PROFUNDIDADE_DO_FORCE_COLOR, env.FORCE_COLOR)) return PROFUNDIDADE_DO_FORCE_COLOR[env.FORCE_COLOR];
    const colorterm = String(env.COLORTERM ?? '').toLowerCase();
    if (colorterm === 'truecolor' || colorterm === '24bit' || env.WT_SESSION) return 24;
    if (env.TERM === 'dumb') return 0;
    if (env.TERM_PROGRAM === 'Apple_Terminal') return 24;
    if (String(env.TERM ?? '').includes('256color')) return 8;
    return 4;
}

/** `--cores` lido sem carregar o Ink (tem de ser conhecido antes dele). */
export function opcoesDeCor(argv) {
    const valor = nome => {
        const i = argv.indexOf(nome);
        const v = i >= 0 ? argv[i + 1] : undefined;
        return v === undefined || v.startsWith('--') ? undefined : v;
    };
    return { cores: valor('--cores') };
}

/** O Ink pinta com o chalk, que lê FORCE_COLOR ao carregar: alinha-se com a profundidade escolhida. */
export function valorDeForcarCor(profundidade) {
    return FORCE_COLOR_DA_PROFUNDIDADE[profundidade];
}

/** Um símbolo por estado de uma UC, para o texto simples (as chaves são as de `resumoDoEstado`). */
export const SIMBOLOS = Object.freeze({
    feito: '✔',
    falhou: '✖',
    incerto: '▲',
    porFazer: '○'
});
