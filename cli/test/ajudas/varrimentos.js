import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { comBlocos, painelDe } from './paineis.js';

// R573: as verificações que desenham o ecrã em centenas de combinações de estado, tamanho e painel. Cada ficheiro `varrimento-*.test.js` corre uma parte (e o da ronda, outra), porque o limite
// de 60 s vale para o ficheiro inteiro e a máquina do CI é várias vezes mais lenta. O `varrimento-partes.test.js` confere que as partes juntas dão todas.
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { renderToString } = await import('ink');
const { EcraEstado, TECLAS_VIVAS } = await import('../../src/app.js');
const { ESTADOS_DEMO } = await import('../../src/dados-demo.js');
const { contagemDaHoraH, juntarPainel, painelDeDemonstracao } = await import('../../src/dados-dos-paineis.js');
const { algarismos, NOMES_DOS_PAINEIS, TAMANHOS_DOS_ALGARISMOS } = await import('../../src/paineis.js');
const { ASPETO: T } = await import('../../src/aspeto.js');

const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'c', 'r']);
const estadoDe = (id, mais = {}) => { const e = { ...ESTADOS_DEMO.find(x => x.id === id), ...mais }; return juntarPainel(e, painelDeDemonstracao(e)); }, comPainel = estadoDe;
const cru = (estado, colunas, linhas, props = {}) => { const a = render(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, ...props })), q = a.lastFrame(); a.unmount(); return q; };
const desenhar = (estado, { colunas, linhas, ...props }) => semCor(cru(estado, colunas, linhas, props));
const naLargura = (estado, colunas, linhas, props) => semCor(renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, ...props }), { columns: colunas }));
const TAMANHOS = [[80, 24], [80, 40], [99, 29], [100, 30], [115, 33], [116, 34], [140, 45], [140, 60], [159, 50], [160, 33], [200, 60], [320, 95]];
const JANELAS = [[80, 24], [90, 28], [99, 40], [100, 30], [107, 32], [115, 33], [120, 36], [128, 40], [140, 50], [159, 44], [160, 33], [180, 48], [200, 56], [216, 62], [260, 80], [365, 100]];
export const CONSOLA = Array.from({ length: 200 }, (_, i) => `[03/02/2027, 14:0${i % 10}:12] Faltam ${134 - i}.0 minutos. A verificar de novo em 30s...`);

/** Cada parte corre num ficheiro: juntas são todos os estados. */
export const PARTES_DAS_LINHAS = [['espera'], ['incerta'], ['terminou-real'], ['verificacao'], ['sem-dados']];
export const ESTADOS_DAS_MOLDURAS = ['espera', 'incerta', 'sem-dados'], PARTES_DAS_MOLDURAS = [['espera', 0], ['espera', 1], ['incerta', 0], ['incerta', 1], ['sem-dados', 0, 1]];

/** As molduras têm de fechar: cada linha do corpo com a largura toda, e cada canto com o seu par por baixo ou por cima. */
export function moldurasCertas(quadro, colunas, onde) {
    const ls = quadro.split('\n').map(l => [...l]);
    ls.forEach((l, y) => l.forEach((c, x) => {
        if (c === '╭' || c === '╮') { let b = y + 1; while (ls[b]?.[x] === '│') b++; assert.equal(ls[b]?.[x], c === '╭' ? '╰' : '╯', `${onde}: a borda que começa em ${x},${y} não fecha`); }
        if (c === '╰' || c === '╯') { let b = y - 1; while (ls[b]?.[x] === '│') b--; assert.equal(ls[b]?.[x], c === '╰' ? '╭' : '╮', `${onde}: a borda que acaba em ${x},${y} não tem início`); }
    }));
    assert.ok(!/╭─[^╭╮]*…[^╭╮]*╮/u.test(quadro), `${onde}: um título cortado ${/╭─[^╭╮]*…[^╭╮]*╮/u.exec(quadro)?.[0]}`);
    assert.ok(ls.every(l => l.length <= colunas), `${onde}: há linhas mais largas do que a janela`);
}

/** R568: todas as linhas com a largura do terminal, em cada tamanho e painel ampliado. @param {string[]} ids */
export function linhasInteiras(ids) {
    for (const [colunas, linhas] of TAMANHOS) for (const id of ids) for (const foco of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        const ls = desenhar({ ...comPainel(id), ajudaDoIA: 'uma frase', porConfigurar: [{ nome: 'Conta', detalhe: 'carrega em c' }] }, { colunas, linhas, foco, zoom: foco > 0, consola: ['uma linha'] }).split('\n');
        assert.equal(ls.length, linhas);
        for (const l of ls) assert.equal([...l].length, colunas, `${id} ${colunas}×${linhas} painel ${foco}: «${l}»`);
        assert.match(ls.at(-1), foco ? /Tab painel seguinte.*Ctrl\+C sair/ : /Ctrl\+C sair/);
        if (foco) { assert.match(ls.find(l => l.includes('╭')), new RegExp(`${foco} ${NOMES_DOS_PAINEIS[foco]}`)); assert.equal(ls.filter(l => l.includes('╭')).length, 1, 'ampliado fica sozinho'); }
    }
}

/** R569: a situação lê-se inteira em cada estado e tamanho. */
export function situacaoInteira() {
    for (const e of ESTADOS_DEMO.filter(x => x.situacao?.[0])) for (const [colunas, linhas] of TAMANHOS) {
        const q = desenhar(comPainel(e.id), { colunas, linhas });
        const situacao = e.situacao[0] === 'A aguardar a abertura' && e.contador.startsWith('T-') ? (/abre hoje|\d · hoje às/.test(q) ? 'hoje às' : 'até à abertura') : e.situacao[0]; // R570: o rótulo dos algarismos já o diz
        const dentro = painelDe(q, 'Hora H'), lido = `${dentro.titulo} ${dentro.linhas.map(l => l.replace(/[█]/gu, ' ')).join(' ')}`.replace(/\s+/gu, ' ');
        assert.ok(situacao.split(' ').every(p => lido.includes(p)), `${e.id} ${colunas}×${linhas}: «${e.situacao[0]}»\n${q}`);
    }
}

/** R572: a contagem e as inscritas em algarismos largos. @param {number} parte @param {number} partes */
export function algarismosLargos(parte, partes) {
    const casos = [...['0:00:09', '0:12:34', '2:14:00', '9:59:59', '23:59:59'].map(c => estadoDe('espera', { contador: `T-${c}` })), estadoDe('espera', { contador: 'T-75d 20:28:00' }), ...ESTADOS_DEMO.filter(e => e.contador.startsWith('T-') || contagemDaHoraH(estadoDe(e.id)).valor.includes('/')).map(e => estadoDe(e.id))];
    for (const e of casos.filter((_, i) => i % partes === parte)) for (const [c, l] of JANELAS) {
        const { valor, cor = 'texto' } = contagemDaHoraH(e), linhas = comBlocos(cru(e, c, l), T[cor]).split('\n');
        const inteiro = TAMANHOS_DOS_ALGARISMOS.some(t => algarismos(valor, t).every(g => linhas.some(x => x.includes(g.trimEnd()))));
        const semHoras = valor.startsWith('0:') && TAMANHOS_DOS_ALGARISMOS.some(t => algarismos(valor.slice(2), t).every(g => linhas.some(x => x.includes(g.trimEnd())))); // R573: na última hora, só os minutos e os segundos
        const curto = /^\d+:\d\d:\d\d$/.test(valor) && TAMANHOS_DOS_ALGARISMOS.some(t => algarismos(valor.slice(0, -3), t).every(g => linhas.some(x => x.includes(g.trimEnd()))));
        assert.ok(inteiro || semHoras || (c < 128 && curto && (linhas.join('').includes(valor) || linhas.join('').includes('Processo parado'))), `${e.id}: ${valor} a ${c}×${l}\n${linhas.slice(0, 14).join('\n')}`);
    }
}

/** R573: as molduras fecham em qualquer largura de 80 a 240. Cada parte é um estado e as metades das larguras que lhe cabem. @param {any[]} parte */
export function moldurasEmTodasAsLarguras([estado, ...metades]) {
    for (const [k, id] of ESTADOS_DAS_MOLDURAS.entries()) if (id === estado) for (let c = 80 + k; c <= 240; c += 3) if (metades.includes(Math.floor((c - 80) / 3) % 2)) for (const l of [24, 33, 47, 62]) {
        const q = naLargura(estadoDe(id), c, l, { consola: c % 2 ? CONSOLA : undefined });
        assert.equal(q.split('\n').length, l, `${id} ${c}×${l}`); moldurasCertas(q, c, `${id} ${c}×${l}`);
    }
}
