// R570 (D504): ler um painel pelo nome num ecrã desenhado (sem cores), e saber que opção está escolhida nas Configurações largas.
const letras = l => [...l];

/** O texto de dentro do painel `nome` (com ou sem número), linha a linha; `null` quando não há esse painel. @param {string} quadro @param {string} nome @param {number} [qual] */
export function painelDe(quadro, nome, qual = 0) {
    const ls = quadro.split('\n').map(letras), achados = [];
    ls.forEach((l, y) => {
        const texto = l.join('');
        for (const m of texto.matchAll(/╭─ (?:\d )?([^╭╮]+?) ─[^╭╮]*╮/gu)) if (m[1] === nome || m[1].startsWith(`${nome} ─`)) achados.push({ y, x: letras(texto.slice(0, m.index)).length, largura: letras(m[0]).length, titulo: m[0] });
    });
    const p = achados[qual];
    if (!p) return null;
    const dentro = [];
    for (let y = p.y + 1; y < ls.length && ls[y][p.x] === '│'; y++) dentro.push(ls[y].slice(p.x + 2, p.x + p.largura - 2).join('').trimEnd());
    return { titulo: p.titulo, x: p.x + 1, y: p.y + 1, linhas: dentro, texto: dentro.join('\n').replace(/\s+/gu, ' ').trim() };
}

/** O nome da opção escolhida nas Configurações largas: o painel de baixo leva-o no título. */
export const opcaoEscolhida = quadro => /╭─ ([^╭╮─]+?) ─+ opção escolhida ─╮/u.exec(quadro)?.[1] ?? null;

/** O quadro sem cores, com as células pintadas de `cor` («#RRGGBB») escritas como `█`: para ler o que se desenha só com o fundo. @param {string} quadro @param {string} cor */
export function comBlocos(quadro, cor) {
    const rgb = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(';');
    return quadro.replace(new RegExp(`\\u001B\\[48;2;${rgb}m( +)(?=\\u001B)`, 'gu'), (_, e) => '█'.repeat(e.length)).replace(/\u001B\[[0-9;?]*[A-Za-z]/gu, '');
}

/** Se o contador («T-2:14:00») está desenhado em algarismos da cor `cor`, num dos tamanhos do ecrã, com ou sem os segundos. */
export async function temAlgarismos(quadro, contador, cor) {
    const { algarismos, TAMANHOS_DOS_ALGARISMOS } = await import('../../src/paineis.js');
    const conta = contador.replace(/^T-/, ''), linhas = comBlocos(quadro, cor).split('\n');
    return [conta, conta.replace(/:\d\d$/, '')].some(c => TAMANHOS_DOS_ALGARISMOS.some(p => algarismos(c, p)?.every(l => linhas.some(x => x.includes(l.trimEnd())))));
}
