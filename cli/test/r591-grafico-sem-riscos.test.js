import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { barrasDoGrafico } from './ajudas/barras-do-grafico.js';

// R592 (D527): o gráfico da ligação são barras. Com letras, entre duas linhas (e entre duas colunas) o Terminal.app deixava faixas por pintar, e viam-se riscos. Cada barra é feita só de
// células pintadas, todas da mesma maneira: não há letras no corpo nem no topo, e por isso não há riscos nem topos desalinhados.
process.env.FORCE_COLOR = '3';
const { renderToString } = await import('ink');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/app.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');
const { juntarPainel, painelDeDemonstracao } = await import('../src/dados-dos-paineis.js');
const { corDaResposta, curva } = await import('../src/curva.js');

const rgb = cor => [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(';');
const ecra = (tempos, c = 140, l = 45) => {
    const e = ESTADOS_DEMO.find(x => x.id === 'espera'), estado = structuredClone(juntarPainel(e, painelDeDemonstracao(e)));
    Object.assign(estado.painel.aoVivo.ligacao, { amostras: tempos.map(ms => ({ em: '', estado: 200, ms })), ultimaMs: tempos.at(-1) });
    estado.alvos = estado.alvos.map(({ etapa, passo, ...a }) => a); estado.prontidao = estado.prontidao.map(({ aVerificar, ...p }) => p);
    return barrasDoGrafico(renderToString(h(EcraEstado, { estado, colunas: c, linhas: l, foco: 3, zoom: true, vivas: TECLAS_VIVAS }), { columns: c }));
};

const ONDA = Array.from({ length: 60 }, (_, i) => Math.round(400 + 350 * Math.sin(i / 4)));

test('592: as barras são só células pintadas, sem uma única letra, do corpo ao topo', () => {
    for (const [c, l] of [[100, 30], [140, 45], [207, 58]]) { const cs = ecra(ONDA, c, l).flat(); assert.ok(cs.length > 50); assert.ok(cs.every(x => x.ch === ' ')); }
});

test('592: cada barra tem uma célula de largura, a mesma cor de cima a baixo e nenhuma falha, e está separada das vizinhas', () => {
    const q = ecra(ONDA), linhas = q.map((l, y) => [l, y]).filter(([l]) => l.length), base = linhas.at(-1)[0], colunas = base.map(c => c.x);
    assert.ok(colunas.length > 20); colunas.slice(1).forEach((x, k) => assert.equal(x - colunas[k], 2, 'uma célula de intervalo'));
    for (const b of base) {
        const alturas = linhas.filter(([l]) => l.some(c => c.x === b.x)).map(([, y]) => y), cores = new Set(linhas.flatMap(([l]) => l.filter(c => c.x === b.x).map(c => c.fundo)));
        assert.equal(cores.size, 1, `barra ${b.x}`); assert.equal(alturas.at(-1) - alturas[0] + 1, alturas.length, `barra ${b.x} sem falhas`);
    }
    assert.ok(linhas.every(([l]) => l.every(c => colunas.includes(c.x))), 'nada fora das barras');
});

test('592: a cor de cada barra é a da resposta que ela mostra, com a mais recente à direita', () => {
    const muitas = Array.from({ length: 160 }, (_, i) => Math.round(400 + 350 * Math.sin(i / 4))), base = ecra(muitas).filter(l => l.length).at(-1);
    assert.deepEqual(base.map(c => c.fundo), muitas.slice(-base.length).map(v => rgb(corDaResposta(v))));
});

test('592: a escala pode ser dada, e então não muda com as respostas à vista', () => {
    assert.equal(curva([50, 50, 50], 6, 4).maximo, 100); assert.equal(curva([50, 50, 50], 6, 4, { topo: 2000 }).maximo, 2000);
    assert.equal(curva([50, 900, 50], 6, 4, { topo: 1000 }).linhas.length, 4);
});

// R592 (D528): o gráfico é rígido. Uma barra nunca muda de altura nem de cor enquanto está à vista: só anda para a esquerda quando chega outra.
const perfil = (v, c, l, x) => { const q = curva(v, c, l, x); return { maximo: q.maximo, barras: Array.from({ length: Math.ceil(c / 2) }, (_, b) => { const k = c - 1 - 2 * b; return `${q.linhas.filter(y => y[k] === '█').length} ${q.tempos[k]}`; }) }; };

test('592: uma resposta nova empurra as outras um lugar, e nenhuma muda de altura nem de cor', () => {
    const v = Array.from({ length: 200 }, (_, i) => Math.round(90 + 25 * Math.sin(i * 1.7) + 9 * Math.sin(i * 0.9)));
    for (const [c, l] of [[17, 3], [39, 6], [60, 14]]) for (let n = 1; n < v.length; n++) {
        const antes = perfil(v.slice(0, n), c, l), depois = perfil(v.slice(0, n + 1), c, l);
        if (antes.maximo === depois.maximo) assert.deepEqual(depois.barras.slice(1), antes.barras.slice(0, -1), `${c}×${l} com ${n}`);
    }
});

test('592: a escala não vai e volta quando as respostas andam perto de um limite', () => {
    const v = Array.from({ length: 400 }, (_, i) => 88 + (i % 11 === 0 ? 9 : 0) + (i % 3)), topos = Array.from({ length: 380 }, (_, n) => curva(v.slice(Math.max(0, n - 100), n + 20), 17, 3).maximo);
    assert.ok(topos.filter((x, i) => i && x !== topos[i - 1]).length <= 1, topos.join());
    assert.equal(curva([...Array(20).fill(80), 900], 40, 6).maximo, 1000, 'sobe logo'); assert.equal(curva([900, ...Array(60).fill(70)], 40, 6).maximo, 100, 'e desce quando a resposta lenta já lá vai');
});

test('592: a mudar de escala, o gráfico fica na mesma largura', () => {
    const colunas = t => { const b = ecra(Array(80).fill(t)).filter(l => l.length).at(-1).map(c => c.x); return `${b[0]} ${b.at(-1)}`; };
    assert.equal(new Set([60, 140, 900, 1800, 7000].map(colunas)).size, 1);
});

test('592: na demonstração e no screensaver nenhuma barra sobe e desce num instante', async () => {
    const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js'), { DURA_MS, estadoDoMostrador } = await import('../src/mostrador.js'), { ARRANQUE_MS } = await import('../src/arranque-dos-paineis.js');
    const total = cicloDaDemonstracao().reduce((n, q) => n + q.dura, 0), casos = [[ARRANQUE_MS, total, ms => estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms })], [0, 8 * DURA_MS[3], estadoDoMostrador]];
    for (const [de, ate, estado] of casos) for (const [c, l] of [[17, 3], [39, 6]]) {
        let ultima = [], antes = null, escala = null, escalas = 0;
        for (let ms = de; ms < ate; ms += 40) {
            const { amostras, chegada } = estado(ms).painel.aoVivo.ligacao, q = curva(amostras.map(a => a.ms), c, l, chegada), h = Array.from({ length: c }, (_, x) => q.linhas.filter(y => y[x] === '█').length);
            if (q.maximo !== escala) { escala = q.maximo; escalas++; ultima = []; antes = null; } // com outra escala mudam todas, uma vez
            h.forEach((v, x) => { const d = antes ? Math.sign(v - antes[x]) : 0; if (!d) return; assert.ok(!ultima[x] || ultima[x].d === d || ms - ultima[x].ms >= 200, `${c}×${l} coluna ${x} aos ${ms} ms`); ultima[x] = { d, ms }; });
            antes = h;
        }
        assert.ok(escalas <= 8, `a escala mudou ${escalas} vezes`);
    }
});

test('592: uma resposta lenta de vez em quando não faz a escala saltar para cima e para baixo', () => {
    const v = Array.from({ length: 600 }, (_, i) => (i % 60 === 0 ? 97 : 88)), topos = Array.from({ length: 460 }, (_, n) => curva(v.slice(n, n + 120), 39, 6).maximo);
    assert.deepEqual([...new Set(topos)], [150]);
});

test('592: quando os ponteiros assentam, cada lugar é o verdadeiro, e os que não têm resposta ficam apagados', () => {
    assert.deepEqual(curva([80, 90], 17, 3, { ponteiro: { cheio: 1, assenta: 1 } }), curva([80, 90], 17, 3));
});

test('592: no screensaver, uma onda que anda leva a forma inteira, um lugar de cada vez', async () => {
    const { FORMAS_DO_GRAFICO } = await import('../src/mostrador.js'), perfilDe = (f, s) => Array.from({ length: 30 }, (_, x) => f(x, s).toFixed(6));
    for (const nome of ['seno', 'batimento', 'serra', 'duas', 'degraus']) for (let s = 0; s < 6; s += 0.05) {
        const a = perfilDe(FORMAS_DO_GRAFICO[nome], s), b = perfilDe(FORMAS_DO_GRAFICO[nome], s + 0.05), iguais = (x, y) => x.join() === y.join();
        assert.ok(iguais(a, b) || iguais(a.slice(1), b.slice(0, -1)) || iguais(a.slice(0, -1), b.slice(1)), `${nome} aos ${s.toFixed(2)} s`);
    }
});

test('592: na demonstração, as respostas não mudam enquanto o gráfico assenta, e o pico da abertura dura quatro', async () => {
    const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js'), respostas = ms => estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms }).painel.aoVivo.ligacao.amostras.map(a => a.ms);
    for (const ms of [400, 1500, 3100]) assert.deepEqual(respostas(ms), respostas(0));
    const ciclo = cicloDaDemonstracao(), abre = ciclo.slice(0, ciclo.findIndex(q => q.cena === 'inscricoes')).reduce((n, q) => n + q.dura, 0), depois = respostas(abre + 2000), topo = Math.max(...depois);
    assert.ok(topo > 500 && depois.filter(x => x > topo - 15).length >= 4, depois.slice(-20).join());
});
