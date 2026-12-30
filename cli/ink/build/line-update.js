// SNIPER (R595): este ficheiro foi reescrito; ver `../ALTERACOES.md`.
// Só se escrevem as células que mudaram, cada uma por cima da antiga. Nunca se apaga antes de pintar: um terminal que desenhe a meio da escrita mostra a célula de antes ou a de depois, e não um vazio.
import ansiEscapes from 'ansi-escapes';
import stringWidth from 'string-width';
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
// eslint-disable-next-line no-control-regex, regexp/no-control-character -- SGR starts with ESC.
const sgr = /\u{1B}\[([\d;]*)m/gu;
// Ligações, tabulações e outros controlos: escreve-se a linha inteira.
const control = /\p{Control}/u;
// Letras que se juntam à anterior ou que ocupam mais do que uma unidade: só elas precisam de se partir por grafemas.
const composta = /[\p{M}\u200D\uFE0E\uFE0F\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]|[\u{10000}-\u{10FFFF}]/u;
const LIMITE = 500, larguras = new Map(), partidas = new Map();
const larguraDe = letra => {
    let n = larguras.get(letra);
    if (n === undefined) { if (larguras.size > 5000) larguras.clear(); n = stringWidth(letra); larguras.set(letra, n); }
    return n;
};
/** Num espaço sem traços só se vê o fundo. */
const VAZIO = { texto: ' ', letra: '', fundo: '', tracos: '' };
const iguais = (a, b) => a.texto === b.texto && a.fundo === b.fundo && a.tracos === b.tracos && (a.letra === b.letra || (a.texto === ' ' && a.tracos === ''));

/** O estilo depois de mais um código, ou `null` quando não se conhece. */
function estiloCom(estilo, codigos) {
    const p = (codigos || '0').split(';'), tracos = new Set(estilo.tracos ? estilo.tracos.split(';') : []);
    let { letra, fundo } = estilo;
    for (let k = 0; k < p.length; k++) {
        const c = Number(p[k]);
        if (c === 0) { letra = ''; fundo = ''; tracos.clear(); }
        else if (c === 38 || c === 48) {
            const n = p[k + 1] === '2' ? 5 : p[k + 1] === '5' ? 3 : 0;
            if (!n || k + n > p.length) return null;
            const cor = p.slice(k, k + n).join(';');
            if (c === 38) letra = cor; else fundo = cor;
            k += n - 1;
        }
        else if (c === 39) letra = '';
        else if (c === 49) fundo = '';
        else if (c === 22) { tracos.delete('1'); tracos.delete('2'); }
        else if (c >= 1 && c <= 9 && c !== 6) tracos.add(String(c));
        else if (c >= 23 && c <= 29) tracos.delete(String(c - 20));
        else if ((c >= 30 && c <= 37) || (c >= 90 && c <= 97)) letra = String(c);
        else if ((c >= 40 && c <= 47) || (c >= 100 && c <= 107)) fundo = String(c);
        else return null;
    }
    return { letra, fundo, tracos: [...tracos].sort().join(';') };
}

/** As células de uma linha, ou `null` quando tem alguma coisa que não se sabe pôr em células. Uma letra larga ocupa a dela e outra vazia (`texto: ''`). */
function celulasDe(linha) {
    const guardadas = partidas.get(linha);
    if (guardadas !== undefined) return guardadas;
    const partes = [];
    let estilo = { letra: '', fundo: '', tracos: '' }, de = 0, boas = true;
    const juntar = texto => {
        if (!texto) return;
        if (control.test(texto)) { boas = false; return; }
        for (const letra of composta.test(texto) ? Array.from(segmenter.segment(texto), s => s.segment) : texto) {
            const n = larguraDe(letra);
            if (n !== 1 && n !== 2) { boas = false; return; }
            partes.push({ texto: letra, ...estilo });
            if (n === 2) partes.push({ texto: '', ...estilo });
        }
    };
    for (const m of linha.matchAll(sgr)) {
        juntar(linha.slice(de, m.index));
        de = m.index + m[0].length;
        estilo = estiloCom(estilo, m[1]);
        if (!estilo) { boas = false; break; }
    }
    if (boas) juntar(linha.slice(de));
    if (partidas.size >= LIMITE) partidas.clear();
    partidas.set(linha, boas ? partes : null);
    return boas ? partes : null;
}

/** Os códigos que levam de um estilo ao outro. */
function mudar(de, para) {
    if (de.tracos !== para.tracos) return `\u{1B}[0m${[para.tracos, para.letra, para.fundo].filter(Boolean).map(c => `\u{1B}[${c}m`).join('')}`;
    return (de.letra === para.letra ? '' : `\u{1B}[${para.letra || '39'}m`) + (de.fundo === para.fundo ? '' : `\u{1B}[${para.fundo || '49'}m`);
}

/** A linha inteira, por cima da que lá está; o que sobra da antiga limpa-se no fim. Com a linha cheia não há nada a limpar, e o cursor está sobre a última célula. */
export function linhaInteira(next, columns) {
    if (!(columns >= 1)) return ansiEscapes.cursorTo(0) + ansiEscapes.eraseEndLine + next;
    return ansiEscapes.cursorTo(0) + next + (stringWidth(next) < columns ? `\u{1B}[0m${ansiEscapes.eraseEndLine}` : '');
}

export default function lineUpdate(previous, next, columns) {
    if (!(columns >= 1)) return linhaInteira(next, columns);
    const antes = celulasDe(previous), depois = celulasDe(next);
    if (!antes || !depois || antes.length > columns || depois.length > columns) return linhaInteira(next, columns);
    const a = x => antes[x] ?? VAZIO, d = x => depois[x] ?? VAZIO, fim = Math.max(antes.length, depois.length), mudou = x => !iguais(a(x), d(x)), metade = x => a(x).texto === '' || d(x).texto === '';
    // a partir daqui a linha nova está vazia: limpa-se de uma vez
    let vazia = fim;
    while (vazia > 0 && iguais(d(vazia - 1), VAZIO)) vazia--;
    let escrita = '', estilo = VAZIO, x = 0;
    while (x < vazia) {
        if (!mudou(x)) { x++; continue; }
        let de = x, ate = x + 1;
        for (let k = ate; k < vazia && k < ate + 4; k++) if (mudou(k)) ate = k + 1; // um intervalo de poucas células escreve-se também: custa menos do que mudar de lugar
        while (de > 0 && metade(de)) de--; // uma letra larga escreve-se inteira
        while (ate < vazia && metade(ate)) ate++;
        escrita += ansiEscapes.cursorTo(de);
        for (let k = de; k < ate; k++) {
            const c = d(k);
            if (c.texto === '') continue;
            escrita += mudar(estilo, c) + c.texto;
            estilo = c;
        }
        x = ate;
    }
    const limpar = vazia < columns && Array.from({ length: fim - vazia }, (_, k) => vazia + k).some(mudou);
    if (limpar) escrita += ansiEscapes.cursorTo(vazia) + mudar(estilo, VAZIO) + ansiEscapes.eraseEndLine;
    else escrita += mudar(estilo, VAZIO);
    return escrita;
}
