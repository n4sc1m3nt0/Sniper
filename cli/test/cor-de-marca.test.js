// R184 (D185, opção A): a cor de marca é um vermelho diferente do vermelho de erro. Marca o nome «sniper», a linha `━` do cabeçalho e a marca da linha
// selecionada (`▌`, `❯`); o vermelho de erro continua a querer dizer só «falhou» ou perigo (D150). Contraste mínimo de 4,5:1 com o fundo, medido (D163).
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

const { render } = await import('ink-testing-library');
const { EcraEstado } = await import('../src/app.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { EcraConfiguracoes } = await import('../src/ecra-configuracoes.js');
const { EcraPaleta } = await import('../src/ecra-paleta.js');
const { EcraTurmas } = await import('../src/ecra-escolher-turmas.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { ASPETO } = await import('../src/aspeto.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const lin = c => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const canais = hex => [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16)));
const luminancia = hex => { const [r, g, b] = canais(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** CIE Lab (D65) e distância ΔE76: o quanto duas cores se distinguem à vista. */
const lab = hex => {
    const [r, g, b] = canais(hex);
    const [X, Y, Z] = [0.4124 * r + 0.3576 * g + 0.1805 * b, 0.2126 * r + 0.7152 * g + 0.0722 * b, 0.0193 * r + 0.1192 * g + 0.9505 * b];
    const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [fx, fy, fz] = [f(X / 0.95047), f(Y), f(Z / 1.08883)];
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};
const distancia = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

function celulas(quadro) {
    return quadro.split('\n').map(linha => {
        let fg = null;
        const saida = [];
        for (const m of linha.matchAll(/\u001B\[([0-9;]*)m|([^\u001B])/gu)) {
            if (m[2] !== undefined) { saida.push({ c: m[2], fg }); continue; }
            const p = m[1].split(';');
            for (let i = 0; i < p.length; i++) {
                if (p[i] === '0' || p[i] === '39') fg = null;
                else if (p[i] === '38' && p[i + 1] === '2') { fg = p.slice(i + 2, i + 5).join(','); i += 4; } else if (p[i] === '48' && p[i + 1] === '2') i += 4;
            }
        }
        return saida;
    });
}
/** As cores (r,g,b) das células de um símbolo no quadro. */
const coresDe = (quadro, simbolo) => celulas(quadro).flat().filter(x => x.c === simbolo).map(x => x.fg);
const coresDoNome = quadro => { const l = celulas(quadro).find(l => l.map(x => x.c).join('').includes('sniper')); const i = l.map(x => x.c).join('').indexOf('sniper'); return l.slice(i, i + 6).map(x => x.fg); };

const SEM_FALHA = ESTADOS_DEMO.find(e => e.id === 'espera');
const estado = (e = SEM_FALHA) => render(h(EcraEstado, { estado: e, colunas: 100, linhas: 30 })).lastFrame();

test('a cor de marca existe, tem 4,5:1 com o fundo e distingue-se do vermelho de erro', () => {
    assert.match(ASPETO.marca, /^#[0-9A-F]{6}$/i);
    assert.ok(contraste(ASPETO.marca, ASPETO.fundo) >= 4.5, `contraste ${contraste(ASPETO.marca, ASPETO.fundo).toFixed(2)}`);
    assert.notEqual(ASPETO.marca.toLowerCase(), ASPETO.vermelho.toLowerCase());
    assert.ok(distancia(ASPETO.marca, ASPETO.vermelho) >= 15, `ΔE ${distancia(ASPETO.marca, ASPETO.vermelho).toFixed(1)}: tem de se ver que não é a mesma cor`);
});

test('o nome «sniper» e a linha ━ do cabeçalho têm a cor de marca, no estado, na ajuda e nas Configurações', () => {
    const quadros = {
        estado: estado(),
        ajuda: render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 30 })).lastFrame(),
        configuracoes: render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, colunas: 80, linhas: 24 })).lastFrame()
    };
    for (const [nome, q] of Object.entries(quadros)) {
        assert.ok(coresDoNome(q).every(c => c === rgb(ASPETO.marca)), `${nome}: o nome`);
        const linha = coresDe(q, '━');
        assert.ok(linha.length >= (nome === 'configuracoes' ? 78 : 90) && linha.every(c => c === rgb(ASPETO.marca)), `${nome}: a linha ━`);
    }
});

test('a marca da linha selecionada (▌ no estado, ❯ nas Configurações) tem a cor de marca', () => {
    const e = ESTADOS_DEMO.find(x => x.alvos.length);
    assert.deepEqual([...new Set(coresDe(estado(e), '▌'))], [rgb(ASPETO.marca)]);
    const c = render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, cursor: 1, colunas: 80, linhas: 24 })).lastFrame();
    assert.deepEqual([...new Set(coresDe(c, '❯'))], [rgb(ASPETO.marca)]);
});

test('o vermelho de erro não se mistura com a marca: o ✗ e a «GRAVAÇÃO REAL» continuam no vermelho de erro', () => {
    const falha = estado(ESTADOS_DEMO.find(e => e.id === 'falha'));
    assert.ok(coresDe(falha, '✗').length > 0);
    assert.ok(coresDe(falha, '✗').every(c => c === rgb(ASPETO.vermelho)), '✗ vermelho de erro');
    const real = estado(ESTADOS_DEMO.find(e => e.modo === 'gravacao'));
    const letras = celulas(real).find(l => l.map(x => x.c).join('').includes('GRAVAÇÃO REAL'));
    const i = letras.map(x => x.c).join('').indexOf('GRAVAÇÃO REAL');
    assert.ok(letras.slice(i, i + 13).every(x => x.fg === rgb(ASPETO.vermelho)), 'GRAVAÇÃO REAL vermelho de erro');
});

// ---- a segunda metade da D185 (R186): a paleta, as turmas e os títulos ----

const GRUPOS = [{ indice: 0, uc: 'Análise', tipo: 'TP', oferta: ['TP1', 'TP2', 'TP3'] }];
const turmas = extra => render(h(EcraTurmas, { modo: 'simulacao', hora: '14:32', proposta: { erro: null, grupos: GRUPOS, jaPreenchidas: 0 }, indice: 0, cursor: 1, marcadas: [], escolhas: [], colunas: 100, linhas: 30, ...extra })).lastFrame();

test('a marca da linha selecionada da paleta (▌) e das turmas (❯ e a turma) tem a cor de marca', () => {
    const p = render(h(EcraPaleta, { modo: 'simulacao', hora: '14:32', paleta: { texto: '', indice: 0, mostrado: null }, colunas: 100, linhas: 30 })).lastFrame();
    assert.deepEqual([...new Set(coresDe(p, '▌'))], [rgb(ASPETO.marca)], 'paleta ▌');
    const t = turmas();
    assert.deepEqual([...new Set(coresDe(t, '❯'))], [rgb(ASPETO.marca)], 'turmas ❯');
    const linha = celulas(t).find(l => l.map(x => x.c).join('').includes('TP2'));
    const i = linha.map(x => x.c).join('').indexOf('TP2');
    assert.ok(linha.slice(i, i + 3).every(x => x.fg === rgb(ASPETO.marca)), 'a turma selecionada');
    const outra = celulas(t).find(l => l.map(x => x.c).join('').includes('TP1'));
    const j = outra.map(x => x.c).join('').indexOf('TP1');
    assert.ok(outra.slice(j, j + 3).every(x => x.fg !== rgb(ASPETO.marca)), 'as outras turmas não');
});

test('os títulos de secção (Alvos, Ajuda, Configurações, Turmas...) têm a cor de marca, e o resto do texto não', () => {
    const quadros = {
        Alvos: estado(),
        Ajuda: render(h(EcraAjuda, { modo: 'simulacao', hora: '14:32', colunas: 100, linhas: 30 })).lastFrame(),
        'Configurações': render(h(EcraConfiguracoes, { modo: 'simulacao', hora: '14:32', horaH: '16:46', credenciais: { utilizador: true, palavraPasse: true }, colunas: 80, linhas: 24 })).lastFrame()
    };
    for (const [titulo, q] of Object.entries(quadros)) {
        const linha = celulas(q).find(l => new RegExp(`(?:^|╭─ (?:\\d )?)\\s*${titulo} `).test(l.map(x => x.c).join('')));
        assert.ok(linha, `não achei o título ${titulo}`);
        const i = linha.map(x => x.c).join('').indexOf(titulo);
        assert.ok(linha.slice(i, i + titulo.length).every(x => x.fg === rgb(ASPETO.marca)), `${titulo}: letras na cor de marca`);
    }
    const ajuda = celulas(quadros.Ajuda).flat();
    const frase = 'Em SIMULAÇÃO nada é gravado.';
    const l = celulas(quadros.Ajuda).find(x => x.map(y => y.c).join('').includes(frase));
    const k = l.map(x => x.c).join('').indexOf(frase);
    assert.ok(l.slice(k, k + frase.length).every(x => x.fg === rgb(ASPETO.texto)), 'o texto corrente continua na cor do texto');
    assert.ok(ajuda.length > 0);
});

test('num título só o nome leva a cor de marca: a contagem («Alvos  3/5») fica na cor do texto', () => {
    const e = ESTADOS_DEMO.find(x => x.alvos.length && x.contagem);
    const linha = celulas(estado(e)).find(l => l.map(x => x.c).join('').includes('5 Alvos'));
    const t = linha.map(x => x.c).join('');
    const i = t.lastIndexOf(e.contagem);
    assert.ok(i > 0, 'a contagem está no título');
    assert.ok(linha.slice(i, i + e.contagem.length).every(x => x.fg === rgb(ASPETO.texto)), 'contagem na cor do texto');
});
