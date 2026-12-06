// Rato (R311, U12a, D268): o leitor PURO das sequências SGR do rato. Sem React, sem Ink, sem terminal, sem ficheiros.
// Formato: `ESC [ < b ; x ; y M` (carregar, roda, movimento) ou `... m` (largar). As posições começam em 1.
// `b`: bits 0-1 = botão (0 esquerdo, 1 meio, 2 direito, 3 nenhum), 4 = shift, 8 = alt, 16 = ctrl, 32 = movimento, 64 = roda
// (64 cima, 65 baixo, 66 esquerda, 67 direita). Nada aqui aciona nada: só diz o que chegou. Quem decide o que um clique faz
// é a app (U12c, U12d), e nunca por clique o que tem efeito fora do ecrã (D268).

// D168 (R148): com o modo de rato ligado, a roda deixa de rolar o histórico do shell por cima do ecrã alternativo (Terminal.app).
// `?1000` (botões e roda) e `?1006` (coordenadas SGR). Nunca `?1002` nem `?1003`: o movimento enche a entrada de eventos (D268: sem hover).
export const ATIVAR_RATO = '\u001B[?1000h\u001B[?1006h';
export const DESATIVAR_RATO = '\u001B[?1006l\u001B[?1000l';

const BOTOES = ['esquerdo', 'meio', 'direito'];
const RODA = ['cima', 'baixo', 'esquerda', 'direita'];

/** Uma sequência SGR completa e nada mais. */
const UM_EVENTO = /^\u001B\[<(\d{1,3});(\d{1,5});(\d{1,5})([Mm])$/;
/** Tudo o que parece uma sequência de rato acabada (mesmo mal formada): sai sempre do texto, para nunca virar teclas. */
const PARECE_RATO = /\u001B\[<[\d;]*[Mm]/g;
/** Uma sequência de rato ainda por acabar, no fim do bloco. O Esc sozinho ou com `[` não conta: é uma tecla. */
const POR_ACABAR = /\u001B\[<[\d;]*$/;
/** A maior sequência válida tem 19 carateres; acima disto o que está no fim não é um rato à espera da outra metade. */
const MAX_POR_ACABAR = 24;

/**
 * Lê UMA sequência SGR de rato. Devolve `null` para tudo o que não for uma, sem lançar.
 * @param {unknown} texto
 * @returns {{ tipo: 'carrega' | 'solta', botao: string, x: number, y: number, shift: boolean, alt: boolean, ctrl: boolean }
 *   | { tipo: 'movimento', botao: string | null, x: number, y: number, shift: boolean, alt: boolean, ctrl: boolean }
 *   | { tipo: 'roda', direcao: string, x: number, y: number, shift: boolean, alt: boolean, ctrl: boolean } | null}
 */
export function lerEventoDeRato(texto) {
    if (typeof texto !== 'string') return null;
    const achado = UM_EVENTO.exec(texto);
    if (!achado) return null;
    const b = Number(achado[1]);
    const x = Number(achado[2]);
    const y = Number(achado[3]);
    const largou = achado[4] === 'm';
    if (b > 127 || x < 1 || y < 1) return null;
    const comum = { x, y, shift: (b & 4) !== 0, alt: (b & 8) !== 0, ctrl: (b & 16) !== 0 };
    const movimento = (b & 32) !== 0;
    const roda = (b & 64) !== 0;
    const baixo = b & 3;
    if (roda) {
        if (movimento || largou) return null; // a roda nunca se «larga» nem se move
        return { tipo: 'roda', direcao: RODA[baixo], ...comum };
    }
    if (movimento) {
        if (largou) return null;
        return { tipo: 'movimento', botao: baixo === 3 ? null : BOTOES[baixo], ...comum };
    }
    if (baixo === 3) return null; // «nenhum botão» só faz sentido no movimento
    return { tipo: largou ? 'solta' : 'carrega', botao: BOTOES[baixo], ...comum };
}

/**
 * Tira de um bloco de texto da entrada todas as sequências de rato e devolve os eventos, o resto (o que não era rato, na ordem)
 * e o `pendente` (uma sequência cortada no fim do bloco, para juntar ao bloco seguinte). Nunca lança.
 * Uma sequência que parece rato mas não é válida sai do resto e não dá evento: nunca chega à app como teclas.
 * @param {unknown} texto
 * @returns {{ eventos: NonNullable<ReturnType<typeof lerEventoDeRato>>[], resto: string, pendente: string }}
 */
export function extrairEventosDeRato(texto) {
    if (typeof texto !== 'string') return { eventos: [], resto: '', pendente: '' };
    const eventos = [];
    let resto = texto.replace(PARECE_RATO, achado => {
        const evento = lerEventoDeRato(achado);
        if (evento) eventos.push(evento);
        return '';
    });
    let pendente = '';
    const cortado = POR_ACABAR.exec(resto);
    if (cortado) {
        resto = resto.slice(0, cortado.index);
        if (cortado[0].length <= MAX_POR_ACABAR) pendente = cortado[0];
    }
    return { eventos, resto, pendente };
}
