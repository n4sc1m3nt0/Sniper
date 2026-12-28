// R568 (D502): o que está escrito dentro dos painéis, para os testes que conferem o texto e a ordem dele. Tira as bordas: cada linha fica com o texto do painel da esquerda a
// começar na coluna 1 e, havendo dois lado a lado, o da direita a começar em `colunas - 29`. O título e a nota dele ficam como «Nome  nota ────». A moldura prova-se nos testes dela.
const SEGMENTO = /[│╭╰][^│╭╮╰╯]*[│╮╯]/gu;

/** @param {string} quadro sem cores */
export function semMoldura(quadro) {
    return quadro.split('\n').map(linha => {
        const partes = linha.match(SEGMENTO);
        if (!partes || partes.join('') !== linha) return linha;
        const textos = partes.map(p => {
            if (p.startsWith('╰')) return '';
            if (!p.startsWith('╭')) return p.slice(2, -2).trimEnd();
            const [, nome, nota] = /^╭─ (.*?) ─+(?: (.+) )?─╮$/u.exec(p) ?? [];
            const titulo = `${nome}${nota ? `  ${nota}` : ''} `;
            return titulo + '─'.repeat(Math.max(0, [...p].length - 4 - [...titulo].length));
        });
        return ` ${textos.map((t, i) => (i < textos.length - 1 ? t + ' '.repeat(Math.max(0, [...partes[i]].length + 2 - [...t].length)) : t)).join('')}`.padEnd(linha.length);
    }).join('\n');
}
