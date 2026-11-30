// Tema e símbolos da CLI guiada (docs/DESIGN-CLI.md, D91, D92, D94, D96).
// Dois temas (escuro e claro), em 24 bits, 256 ou 16 cores, sobre o fundo do terminal (D119, D122).
// Os fundos de realce (linha selecionada, bloco da consola, faixas do veredicto) são pintados (D142, R136).

export const PAPEIS = Object.freeze(['identidade', 'destaque', 'dados', 'sucesso', 'aviso', 'erro', 'secundario']);

// [24 bits, índice das 256 cores, nome das 16 cores]: um tom escolhido para cada profundidade (D119),
// em vez de deixar o Ink arredondar sozinho. O texto e o fundo gerais são sempre os do terminal (D122).
// Os tons de 24 bits são os do mockup (docs/mockup/ASPETO-DA-CLI-v2.html); no claro, as faixas de sucesso, de erro
// e de informação não existem no mockup e são as propostas na R136 (D140).
// Fundos de realce: a 16 cores só a linha tem cor (`gray`); os outros ficam sem preenchimento (`undefined`), como sem cor.
// A 256 cores o cubo não tem tons escuros com tinta que deixem o secundário legível, por isso no escuro as faixas
// ficam sem preenchimento e só a `▎` na cor do estado as marca.
const PALETAS = Object.freeze({
    escuro: {
        identidade: ['#B9B4F2', 147, 'magentaBright'],
        destaque: ['#F2B49C', 216, 'yellowBright'],
        dados: ['#9CC5EE', 153, 'blueBright'],
        sucesso: ['#A9D8A0', 151, 'greenBright'],
        aviso: ['#EBCB86', 222, 'yellow'],
        erro: ['#EE9CA0', 217, 'redBright'],
        secundario: ['#8F8D95', 246, 'gray'],
        tintaSobreCor: ['#1F1E24', 234, 'black'],
        linha: ['#3A3943', 237, 'gray'],
        selecao: ['#25242E', 235, undefined],
        blocoConsola: ['#101015', 233, undefined],
        faixaSucesso: ['#1D2A20', undefined, undefined],
        faixaAviso: ['#2D2819', undefined, undefined],
        faixaErro: ['#2F1F22', undefined, undefined],
        faixaInfo: ['#1B2633', undefined, undefined]
    },
    claro: {
        identidade: ['#5B4FB8', 61, 'magenta'],
        destaque: ['#A34B33', 130, 'blue'],
        dados: ['#245C9C', 25, 'cyan'],
        sucesso: ['#2F6F36', 22, 'green'],
        aviso: ['#7D5508', 94, 'yellow'],
        erro: ['#A3343F', 124, 'red'],
        secundario: ['#6E695F', 59, 'gray'],
        tintaSobreCor: ['#FBF9F5', 231, 'white'],
        linha: ['#CFCABF', 187, 'gray'],
        selecao: ['#EFEBE0', 254, undefined],
        blocoConsola: ['#F1EEE5', 255, undefined],
        faixaSucesso: ['#E6F1DF', 194, undefined],
        faixaAviso: ['#F6EBCF', 230, undefined],
        faixaErro: ['#FAE7E7', 224, undefined],
        faixaInfo: ['#E3EDF8', 195, undefined]
    }
});

/** Os fundos de realce e a linha das bordas (R136); cada um é uma chave do tema criado por `criarTema`. */
export const FUNDOS = Object.freeze(['linha', 'selecao', 'blocoConsola', 'faixaSucesso', 'faixaAviso', 'faixaErro', 'faixaInfo']);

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
    for (const papel of [...PAPEIS, 'tintaSobreCor', ...FUNDOS]) {
        const valor = tabela[papel][coluna];
        t[papel] = profundidade === 0 || valor === undefined ? undefined : coluna === 1 ? `ansi256(${valor})` : valor;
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

/** A profundidade em uso (24, 8, 4 ou 0); só o degradé precisa dela (D140). */
export let PROFUNDIDADE = 24;

/** Escolhe a paleta do terminal; chama-se antes de desenhar. */
export function aplicarTema({ env = {}, tema, cores } = {}) {
    const profundidade = profundidadeDeCor({ env, cores });
    const escolhido = temaDoTerminal({ env, tema });
    TEMA = criarTema({ profundidade, tema: escolhido });
    PROFUNDIDADE = profundidade;
    return { profundidade, tema: escolhido };
}

// O degradé do nome e do troço da linha do cabeçalho: do lilás ao azul do mockup, igual no escuro e no claro.
const DEGRADE = Object.freeze({ de: [0xC4, 0xB5, 0xFD], ate: [0x8C, 0xC8, 0xF0] });

/**
 * Uma cor por posição, para pintar letra a letra. Só a 24 bits há degradé (D140); nas outras
 * profundidades, e sem cor, todas as posições têm o tom liso da identidade.
 * @param {number} quantas
 * @param {number} [profundidade]
 * @returns {Array<string | undefined>}
 */
export function degradeDe(quantas, profundidade = PROFUNDIDADE) {
    if (profundidade !== 24) return Array.from({ length: quantas }, () => TEMA.identidade);
    return Array.from({ length: quantas }, (_, i) => {
        const t = quantas > 1 ? i / (quantas - 1) : 0;
        const [r, g, b] = DEGRADE.de.map((de, k) => Math.round(de + (DEGRADE.ate[k] - de) * t));
        return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    });
}

export const SIMBOLOS = Object.freeze({
    feito: '✔',
    falhou: '✖',
    incerto: '▲',
    porFazer: '○',
    escolhido: '◉',
    cursor: '❯',
    barraCheia: '━',
    barraVazia: '╌',
    ponto: '●',
    barraAviso: '▎',
    barraFaixa: '▍', // 3/8 de célula: os 3 px da barra da faixa no mockup (a `▎` tem 1/4 e ficava mais fina no Mac)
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
