// R592 (D527): as barras do gráfico da ligação são células pintadas. Aqui leem-se do que o Ink escreve: um teste que tire as cores deixa de as ver.
const FUNDO = '25;26;28'; // o fundo da CLI, que também se pinta
/** O texto sem cores, com `█` no lugar de cada célula pintada de outra cor que não o fundo. @param {string} q */
export const comBarras = q => q.split('\n').map(l => {
    let fundo = '', fora = '';
    for (const m of l.matchAll(/\u001B\[([0-9;]*)m|(.)/gu)) { if (m[2] === undefined) { if (m[1].startsWith('48;2;')) fundo = m[1].slice(5); if (/^(?:0|49)?$/.test(m[1])) fundo = ''; } else fora += m[2] === ' ' && fundo && fundo !== FUNDO ? '█' : m[2]; }
    return fora;
}).join('\n');
/** As células pintadas das linhas do gráfico (entre «Resposta» e «Relógio»; ampliado, entre a legenda da cor e o ritmo dos pedidos), linha a linha: `{ ch, fundo, x }`. @param {string} q */
export function barrasDoGrafico(q) {
    const linhas = q.split('\n'), texto = linhas.map(l => l.replace(/\u001B\[[\d;]*m/g, '')), de = texto.findIndex(l => /Resposta |│ Cor .*\d ms ━/.test(l)), ate = texto.findIndex((l, k) => k > de && /│ (?:Relógio|Ritmo dos pedidos) /.test(l));
    return linhas.slice(de + 1, ate).map(l => {
        const fora = []; let fundo = '', x = 0;
        for (const m of l.matchAll(/\u001B\[([0-9;]*)m|(.)/gu)) { if (m[2] === undefined) { if (m[1].startsWith('48;2;')) fundo = m[1].slice(5); if (/^(?:0|49)?$/.test(m[1])) fundo = ''; continue; } if (fundo && fundo !== FUNDO) fora.push({ ch: m[2], fundo, x }); x++; }
        return fora;
    });
}
