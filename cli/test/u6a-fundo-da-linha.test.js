import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Nota: no estado e nas turmas largos (100×30) a lista é a coluna da esquerda (68 colunas), e é só essa que se pinta (as turmas desde a R212, U6d; os detalhes desde a R216, U6h; a paleta desde a R217, U6i).
// R209 (U6a, D194, D228, F18 da auditoria): a linha selecionada de todas as listas (estado, detalhes, turmas, configurações, paleta) leva um fundo de realce
// da margem à margem; as outras linhas ficam com o fundo do ecrã. O texto continua a ter 4,5:1 com o fundo novo (D163). Só uma linha de cada vez está pintada.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { AppTatico, EcraTatico } = await import('../src/ecra-tatico.js');
const { EcraDetalhesTatico } = await import('../src/ecra-tatico-detalhes.js');
const { EcraConfiguracoesTatico } = await import('../src/ecra-tatico-configuracoes.js');
const { EcraPaletaTatica } = await import('../src/ecra-tatico-paleta.js');
const { EcraTurmasTatico } = await import('../src/ecra-tatico-turmas.js');
const { ESTADOS_TATICOS } = await import('../src/dados-tatico.js');
const { TATICO } = await import('../src/tema-tatico.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const lin = c => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const luminancia = hex => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** Uma lista de linhas, cada uma com as suas células `{ c, fg, bg }` (cores em r,g,b). */
function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let fg = null; let bg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], fg, bg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0') { fg = null; bg = null; } else if (p[i] === '39') fg = null;
                else if (p[i] === '49') bg = null;
                else if (p[i] === '38' && p[i + 1] === '2') { fg = p.slice(i + 2, i + 5).join(','); i += 4; } else if (p[i] === '48' && p[i + 1] === '2') { bg = p.slice(i + 2, i + 5).join(','); i += 4; }
            }
        }
        return saida;
    });
}
const SEL = rgb(TATICO.selecao ?? '#000000');
const pintadas = quadro => celulas(quadro).map((l, i) => ({ i, texto: l.map(x => x.c).join(''), n: l.filter(x => x.bg === SEL).length, l })).filter(x => x.n > 0);

const espera = ESTADOS_TATICOS.find(e => e.id === 'espera');
const vazio = ESTADOS_TATICOS.find(e => e.id === 'sem-dados');
const GRUPOS = [{ indice: 0, uc: 'Análise', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] }];
const CRED = { utilizador: true, palavraPasse: true };

const ECRAS = {
    estado: (colunas = 100, linhas = 30) => ({ colunas: colunas >= 100 && linhas >= 30 ? 68 + 2 : colunas, quadro: render(h(EcraTatico, { estado: espera, colunas, linhas })).lastFrame(), marca: '▌', fica: /Álgebra Linear/ }),
    detalhes: (colunas = 100, linhas = 30) => ({ colunas: colunas >= 100 && linhas >= 30 ? 68 + 2 : colunas, quadro: render(h(EcraDetalhesTatico, { estado: espera, caminhos: {}, colunas, linhas })).lastFrame(), marca: '▌', fica: /Álgebra Linear/ }),
    turmas: (colunas = 100, linhas = 30) => ({ colunas: colunas >= 100 && linhas >= 30 ? 68 + 2 : colunas, quadro: render(h(EcraTurmasTatico, { modo: 'simulacao', hora: '14:32', proposta: { erro: null, grupos: GRUPOS, jaPreenchidas: 0 }, indice: 0, cursor: 1, marcadas: [], escolhas: [], colunas, linhas })).lastFrame(), marca: '❯', fica: /TP2/ }),
    configuracoes: (colunas = 100, linhas = 30) => ({ colunas: colunas >= 100 && linhas >= 30 ? 68 + 2 : colunas, quadro: render(h(EcraConfiguracoesTatico, { modo: 'simulacao', hora: '14:32', horaH: '', credenciais: CRED, cursor: 1, colunas, linhas })).lastFrame(), marca: '❯', fica: /Modo|modo/ }),
    paleta: (colunas = 100, linhas = 30) => ({ colunas: colunas >= 100 && linhas >= 30 ? 68 + 2 : colunas, quadro: render(h(EcraPaletaTatica, { modo: 'simulacao', hora: '14:32', paleta: { texto: '', indice: 0, mostrado: null }, colunas, linhas })).lastFrame(), marca: '▌', fica: /./ })
};

test('tema: o fundo de realce existe, vê-se do fundo do ecrã e todo o texto do tema tem 4,5:1 com ele', () => {
    assert.match(TATICO.selecao ?? '', /^#[0-9A-F]{6}$/i);
    assert.notEqual(TATICO.selecao.toLowerCase(), TATICO.fundo.toLowerCase());
    for (const nome of ['texto', 'secundario', 'marca', 'sucesso', 'aviso', 'vermelho', 'dados']) {
        assert.ok(contraste(TATICO[nome], TATICO.selecao) >= 4.5, `${nome} sobre o realce: ${contraste(TATICO[nome], TATICO.selecao).toFixed(2)}`);
    }
});

for (const [nome, desenhar] of Object.entries(ECRAS)) {
    for (const [colunas, linhas] of [[100, 30], [80, 24]]) {
        test(`${nome} a ${colunas}×${linhas}: só a linha da marca tem o fundo de realce, de margem a margem`, () => {
            const { quadro, marca, colunas: largura } = desenhar(colunas, linhas); // `largura`: a do painel que tem a lista
            const p = pintadas(quadro);
            assert.equal(p.length, 1, `linhas pintadas: ${p.map(x => x.texto.trim()).join(' | ')}`);
            assert.ok(p[0].texto.includes(marca), `a linha pintada devia ter ${marca}: «${p[0].texto}»`);
            assert.ok(p[0].n >= largura - 2, `pintada só ${p[0].n} de ${largura - 2} colunas`);
            assert.ok(p[0].l.slice(1, largura - 1).every(x => x.bg === SEL), 'nenhuma célula da largura da lista (texto ou espaço) perde o realce');
        });
    }
}

test('estado sem alvos: nada fica pintado', () => {
    assert.equal(pintadas(render(h(EcraTatico, { estado: vazio, colunas: 100, linhas: 30 })).lastFrame()).length, 0);
});

test('app: ↓ passa o realce ao alvo seguinte (e só a esse)', async () => {
    const a = render(h(AppTatico, { ler: () => espera, intervaloMs: 50 }));
    try {
        const antes = pintadas(a.lastFrame());
        assert.equal(antes.length, 1);
        a.stdin.write('\u001B[B');
        await new Promise(r => setTimeout(r, 80));
        const depois = pintadas(a.lastFrame());
        assert.equal(depois.length, 1);
        assert.equal(depois[0].i, antes[0].i + 1, 'a linha pintada desceu uma');
    } finally { a.unmount(); }
});

test('paleta: o realce segue o índice escolhido, não o primeiro comando', () => {
    const linhaPintada = indice => {
        const p = pintadas(render(h(EcraPaletaTatica, { modo: 'simulacao', hora: '14:32', paleta: { texto: '', indice, mostrado: null }, colunas: 100, linhas: 30 })).lastFrame());
        assert.equal(p.length, 1, `índice ${indice}`);
        assert.ok(p[0].texto.includes('▌'), `índice ${indice}: o realce e a ▌ na mesma linha`);
        return p[0].i;
    };
    const primeira = linhaPintada(0);
    assert.equal(linhaPintada(1), primeira + 1);
    assert.equal(linhaPintada(2), primeira + 2);
});
