// Tema e símbolos da CLI guiada (docs/DESIGN-CLI.md, D91, D92, D94, D96).
// Dois temas (escuro e claro), em 24 bits, 256 ou 16 cores, sobre o fundo do terminal (D119, D122).

export const PAPEIS = Object.freeze(['identidade', 'destaque', 'dados', 'sucesso', 'aviso', 'erro', 'secundario']);

// [24 bits, índice das 256 cores, nome das 16 cores]: um tom escolhido para cada profundidade (D119),
// em vez de deixar o Ink arredondar sozinho. O texto e o fundo são sempre os do terminal (D122).
const PALETAS = Object.freeze({
    escuro: {
        identidade: ['#B9B4F2', 147, 'magentaBright'],
        destaque: ['#F2B49C', 216, 'yellowBright'],
        dados: ['#9CC5EE', 153, 'blueBright'],
        sucesso: ['#A9D8A0', 151, 'greenBright'],
        aviso: ['#EBCB86', 222, 'yellow'],
        erro: ['#EE9CA0', 217, 'redBright'],
        secundario: ['#8F8D95', 246, 'gray'],
        tintaSobreCor: ['#1F1E24', 234, 'black']
    },
    claro: {
        identidade: ['#6B5FC7', 62, 'magenta'],
        destaque: ['#B4583F', 166, 'blue'],
        dados: ['#2F6BB0', 25, 'cyan'],
        sucesso: ['#3F7F45', 65, 'green'],
        aviso: ['#92650A', 94, 'yellow'],
        erro: ['#B0414B', 167, 'red'],
        secundario: ['#8A857C', 102, 'gray'],
        tintaSobreCor: ['#FBF9F5', 231, 'white']
    }
});

const PROFUNDIDADE_DA_OPCAO = Object.freeze({ 24: 24, 256: 8, 16: 4, 0: 0 });
const PROFUNDIDADE_DO_FORCE_COLOR = Object.freeze({ 0: 0, 1: 4, 2: 8, 3: 24 });
const FORCE_COLOR_DA_PROFUNDIDADE = Object.freeze({ 24: '3', 8: '2', 4: '1', 0: '0' });

/**
 * Quantas cores o terminal mostra: 24 (24 bits), 8 (256 cores), 4 (16 cores) ou 0 (nenhuma).
 * Ordem: opção `--cores`, NO_COLOR, FORCE_COLOR, COLORTERM e Windows Terminal, TERM.
 * @param {{ env?: Record<string, string | undefined>, cores?: string }} [pedido]
 */
export function profundidadeDeCor({ env = {}, cores } = {}) {
    if (cores !== undefined && Object.hasOwn(PROFUNDIDADE_DA_OPCAO, cores)) return PROFUNDIDADE_DA_OPCAO[cores];
    if (env.NO_COLOR) return 0;
    if (env.FORCE_COLOR !== undefined && Object.hasOwn(PROFUNDIDADE_DO_FORCE_COLOR, env.FORCE_COLOR)) return PROFUNDIDADE_DO_FORCE_COLOR[env.FORCE_COLOR];
    const colorterm = String(env.COLORTERM ?? '').toLowerCase();
    if (colorterm === 'truecolor' || colorterm === '24bit' || env.WT_SESSION) return 24;
    if (env.TERM === 'dumb') return 0;
    if (String(env.TERM ?? '').includes('256color')) return 8;
    return 4;
}

/** A opção manda; sem ela lê o fundo em COLORFGBG (7 e 15 são claros); na dúvida, escuro. */
export function temaDoTerminal({ env = {}, tema } = {}) {
    if (tema === 'claro' || tema === 'escuro') return tema;
    const fundo = String(env.COLORFGBG ?? '').split(';').pop();
    return fundo === '7' || fundo === '15' ? 'claro' : 'escuro';
}

/** Os papéis de cor de um tema; os antigos (atenuado, borda, info) são nomes de papéis novos. */
export function criarTema({ profundidade, tema }) {
    const tabela = PALETAS[tema] ?? PALETAS.escuro;
    const coluna = profundidade === 24 ? 0 : profundidade === 8 ? 1 : 2;
    const t = { fundo: undefined, barraEstado: undefined, texto: undefined };
    for (const papel of [...PAPEIS, 'tintaSobreCor']) {
        const valor = tabela[papel][coluna];
        t[papel] = profundidade === 0 ? undefined : coluna === 1 ? `ansi256(${valor})` : valor;
    }
    t.atenuado = t.secundario;
    t.borda = t.secundario;
    t.info = t.dados;
    return Object.freeze(t);
}

/** `--tema` e `--cores` lidos sem carregar o Ink (têm de ser conhecidos antes dele). */
export function opcoesDeCor(argv) {
    const valor = nome => {
        const i = argv.indexOf(nome);
        const v = i >= 0 ? argv[i + 1] : undefined;
        return v === undefined || v.startsWith('--') ? undefined : v;
    };
    return { tema: valor('--tema'), cores: valor('--cores') };
}

/** O Ink pinta com o chalk, que lê FORCE_COLOR ao carregar: alinha-se com a profundidade escolhida. */
export function valorDeForcarCor(profundidade) {
    return FORCE_COLOR_DA_PROFUNDIDADE[profundidade];
}

/** Sem chamar `aplicarTema` vale 24 bits e escuro (os testes e o texto simples não precisam de mais). */
export let TEMA = criarTema({ profundidade: 24, tema: 'escuro' });

/** Escolhe a paleta do terminal; chama-se antes de desenhar. */
export function aplicarTema({ env = {}, tema, cores } = {}) {
    const profundidade = profundidadeDeCor({ env, cores });
    const escolhido = temaDoTerminal({ env, tema });
    TEMA = criarTema({ profundidade, tema: escolhido });
    return { profundidade, tema: escolhido };
}

export const SIMBOLOS = Object.freeze({
    feito: '✔',
    falhou: '✖',
    incerto: '▲',
    porFazer: '○',
    escolhido: '◉',
    cursor: '❯',
    aTrabalhar: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    barraCheia: '━',
    barraVazia: '╌',
    ponto: '●',
    barraAviso: '▎',
    grafico: ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█']
});

/**
 * Escolhe o aspeto pelo tamanho do terminal: duas colunas a partir de 100,
 * uma entre 70 e 99, compacto abaixo de 70 colunas ou de 20 linhas.
 * @param {number} colunas
 * @param {number} linhas
 * @returns {'duas-colunas' | 'uma-coluna' | 'compacto'}
 */
export function modoDeTamanho(colunas, linhas) {
    if (colunas < 70 || linhas < 20) return 'compacto';
    if (colunas < 100) return 'uma-coluna';
    return 'duas-colunas';
}
