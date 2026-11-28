// Tema e símbolos da CLI guiada (docs/DESIGN-CLI.md, D91, D92, D94, D96).
// Um só tema, em 24 bits, sobre um fundo próprio.

export const TEMA = Object.freeze({
    fundo: '#16181D',
    barraEstado: '#22262E',
    identidade: '#5DCAA5',
    texto: '#D7DAE0',
    atenuado: '#8B929C',
    borda: '#3A3F4B',
    sucesso: '#97C459',
    aviso: '#EFAB27',
    erro: '#F09595',
    info: '#85B7EB'
});

export const SIMBOLOS = Object.freeze({
    feito: '✔',
    falhou: '✖',
    incerto: '▲',
    porFazer: '○',
    escolhido: '◉',
    cursor: '❯',
    aTrabalhar: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    barraCheia: '█',
    barraVazia: '░',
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
