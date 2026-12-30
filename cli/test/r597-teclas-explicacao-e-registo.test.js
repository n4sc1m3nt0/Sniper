import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createElement as h } from 'react';

process.env.FORCE_COLOR = '3'; // antes de carregar o Ink, para haver cores
const { renderToString } = await import('ink');
const { render } = await import('ink-testing-library');
const { App } = await import('../src/app.js');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/ecra-estado.js');
const { lerConsola } = await import('../src/consola.js');
const { registoAoVivo } = await import('../src/dados-reais.js');
const { ASPETO: T } = await import('../src/aspeto.js');
const { ARRANQUE_MS } = await import('../src/arranque-dos-paineis.js');
const { cicloDaDemonstracao, estadoDoQuadro, momentoDoCiclo } = await import('../src/ciclo-da-demonstracao.js');
const { estadoDoMostrador } = await import('../src/mostrador.js');
const motor = await import('../../site/src/demonstracao/motor.mjs');

const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 'r', 'c']), rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(';');
const semCor = q => q.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, ''), DIA = motor.irPara('hora'), PARADO = motor.estadoDaCli(DIA);
const desenhar = (estado, colunas, linhas, mais = {}) => renderToString(h(EcraEstado, { estado, colunas, linhas, vivas: VIVAS, ...mais }), { columns: colunas });
const CICLO = cicloDaDemonstracao(), INICIOS = CICLO.reduce((l, q) => [...l, l.at(-1) + q.dura], [0]), TOTAL = INICIOS.at(-1);
const noCiclo = (ms, colunas, linhas) => { const { quadro } = momentoDoCiclo(ms); return desenhar(estadoDoQuadro(quadro, { ms }), colunas, linhas, { foco: quadro.foco, zoom: quadro.zoom, arranque: quadro.arranque }); };

/** Os pedaços de cada linha, com o fundo que têm: `[texto, fundo]`. */
function comFundo(quadro) {
    let fundo = null;
    return quadro.split('\n').map(l => l.split(/(\u001B\[[0-9;]*m)/u).flatMap(p => { const m = /^\u001B\[([0-9;]*)m$/u.exec(p); if (!m) return p ? [[p, fundo]] : []; if (m[1].startsWith('48;2;')) fundo = m[1].slice(5); else if (['49', '0', ''].includes(m[1])) fundo = null; return []; }));
}

// R597 (D540): uma tecla nunca tem fundo nem acende, em ecrã nenhum e em momento nenhum.
const TECLA = /^\s*(?:[1-9]|1-[79]|[eicrdn/?]|↑↓|←→|↑↓←→|Enter|Esc|Tab|Espaço|Ctrl\+C)\s*$/u;
const teclasComFundo = (quadro, permitidos = [rgb(T.fundo), rgb(T.selecao)]) => comFundo(quadro).flat().filter(([texto, fundo]) => fundo && !permitidos.includes(fundo) && TECLA.test(texto)).map(([texto]) => texto);

test('597: nenhuma tecla tem fundo: no ecrã principal, na demonstração, no arranque e no screensaver', () => {
    const momentos = [desenhar(PARADO, 120, 36), desenhar(PARADO, 216, 62), desenhar(PARADO, 120, 36, { foco: 7 }), desenhar(PARADO, 216, 62, { foco: 7, zoom: true }), desenhar(PARADO, 80, 24)];
    for (let ms = 0; ms < ARRANQUE_MS; ms += 200) momentos.push(desenhar(PARADO, 120, 36, { arranque: ms }));
    for (let ms = 0; ms < TOTAL; ms += 1100) momentos.push(noCiclo(ms, 120, 36));
    for (let ms = 0; ms < 6000; ms += 300) momentos.push(desenhar(estadoDoMostrador(ms), 120, 36));
    for (const [i, q] of momentos.entries()) { assert.deepEqual(teclasComFundo(q), [], `momento ${i}`); assert.ok(!q.includes('\u001B[7m'), `momento ${i}: nada em cores trocadas`); }
});

test('597: carregar numa tecla não a acende, em nenhum ecrã', { timeout: 30_000 }, async () => {
    const a = render(h(App, {})), esperar = ms => new Promise(r => setTimeout(r, ms));
    try {
        await esperar(200);
        for (const t of ['\u001B[B', '5', '\u001B', '?', '\u001B', '/', '\u001B']) { a.stdin.write(t); await esperar(120); }
        for (const q of a.frames) assert.deepEqual(teclasComFundo(q), []);
    } finally { a.unmount(); }
});

test('597: sem fundo, as teclas do painel Controlos começam na margem do painel e os nomes ficam alinhados', () => {
    const linhas = semCor(desenhar(PARADO, 120, 36)).split('\n'), topo = linhas.findIndex(l => l.includes('7 Controlos')), x = [...linhas[topo].slice(0, linhas[topo].indexOf('╭─ 7'))].length;
    const dentro = linhas.slice(topo + 1).map(l => [...l].slice(x).join('')).filter(l => /^│ [eicrd/?] /.test(l));
    assert.ok(dentro.length >= 5, String(dentro.length));
    for (const l of dentro) { assert.match(l, /^│ \S {2}\S/); assert.match(l, /\S │$/); }
});

// R597 (D542): na demonstração, a explicação vem antes do painel e vê-se bem.
const CLOSEUPS = CICLO.flatMap((q, i) => (q.zoom && !CICLO[i - 1]?.zoom ? [{ q, ms: INICIOS[i] + 60 }] : []));
test('597, 598: a explicação é um painel como os outros, por cima do ampliado, com o título na borda e o passo em que se vai', () => {
    assert.equal(CLOSEUPS.length, 10);
    for (const [c, l] of [[216, 62], [120, 36], [100, 30], [80, 24], [45, 34], [40, 24]]) for (const [k, { q, ms }] of CLOSEUPS.entries()) {
        const quadro = noCiclo(ms, c, l), linhas = semCor(quadro).split('\n'), { titulo, texto } = q.explicacao, onde = `${c}×${l} ${titulo}`;
        const topos = linhas.flatMap((x, y) => (x.startsWith('╭─') ? [y] : [])), fundo = linhas.findIndex(x => x.startsWith('╰'));
        assert.equal(topos.length, 2, onde); assert.equal(topos[1], fundo + 1, `${onde}: os dois painéis seguidos`);
        const dela = linhas.slice(topos[0], fundo + 1), dentro = dela.slice(1, -1).map(x => x.replace(/^│|│$/gu, '').trim()), escrito = `${dela[0]} ${dentro.join(' ')}`.replace(/\s+/g, ' ');
        for (const x of dela) assert.equal([...x].length, c, `${onde}: a largura toda`);
        assert.ok(escrito.includes(titulo) && escrito.includes(texto) && !escrito.includes('…'), `${onde}: ${escrito}`);
        assert.match(dela[0], new RegExp(`[Pp]asso ${k + 1} de 10`), onde);
        assert.equal(dentro.filter(x => !x).length, l >= 30 ? 2 : 0, `${onde}: uma janela baixa não perde linhas com espaço vazio`);
        assert.deepEqual(comFundo(quadro).slice(topos[0], fundo + 1).flat().filter(([, f]) => f && f !== rgb(T.fundo)), [], `${onde}: sem fundo pintado`);
        assert.ok(quadro.split('\n')[topos[0]].includes(`38;2;${rgb(T.marca)}m╭─`), `${onde}: a borda do painel em destaque`);
        assert.ok(linhas.length <= l && linhas.every(x => [...x].length <= c), onde);
    }
});

// R597 (D543): o painel Registo enche-se até à última linha.
/** As linhas da coluna do registo, dentro do painel 6, e quantas ficam vazias no fim. */
function doRegisto(quadro) {
    const linhas = semCor(quadro).split('\n'), topo = linhas.findIndex(l => l.includes('6 Registo'));
    if (topo < 0) return null;
    const x = [...linhas[topo].slice(0, linhas[topo].indexOf('╭─ 6'))].length, dentro = [];
    for (const l of linhas.slice(topo + 1)) { const s = [...l].slice(x, x + 34).join(''); if (s.startsWith('╰')) break; dentro.push(s.slice(1).replace(/│.*$/u, '').trim()); }
    return { altura: dentro.length, vazias: dentro.length - 1 - dentro.findLastIndex(Boolean) };
}
const LOG = Array.from({ length: 200 }, (_, k) => `2027-02-03T16:0${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}.000Z Linha número ${k} do registo.`);
test('597: com um registo longo, o painel enche-se até ao fundo em qualquer tamanho, ampliado ou não', () => {
    const real = { ...PARADO, registo: registoAoVivo(LOG, 'UTC') };
    let vistos = 0;
    for (const c of [40, 46, 60, 76, 80, 100, 120, 170, 216, 300]) for (const l of [24, 36, 62, 108, 130]) for (const mais of [{}, { foco: 6, zoom: true }]) {
        const r = doRegisto(desenhar(real, c, l, { consola: LOG, ...mais }));
        if (r) { assert.equal(r.vazias, 0, `${c}×${l} ${JSON.stringify(mais)}: ${JSON.stringify(r)}`); vistos++; }
    }
    assert.ok(vistos > 60, String(vistos));
});
test('597: a consola lê 200 linhas do ficheiro, mesmo compridas', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-r597-')), caminho = path.join(pasta, 'agendador.log');
    try {
        fs.writeFileSync(caminho, Array.from({ length: 300 }, (_, k) => `linha ${k} ${'x'.repeat(200)}`).join('\n'));
        const lidas = lerConsola(caminho);
        assert.equal(lidas.length, 200); assert.match(lidas[0], /^linha 100 x+$/); assert.match(lidas.at(-1), /^linha 299 x+$/);
    } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
test('597: na demonstração também, com as linhas de espera que o sniper escreve de 30 em 30 segundos', () => {
    const { ms } = CLOSEUPS.find(c => c.q.foco === 6);
    for (const [c, l] of [[45, 34], [80, 24], [120, 36], [120, 60], [150, 70], [216, 62], [240, 80], [300, 100]]) { const r = doRegisto(noCiclo(ms, c, l)); assert.equal(r.vazias, 0, `ampliado a ${c}×${l}: ${JSON.stringify(r)}`); }
    for (const [c, l] of [[45, 60], [64, 108], [76, 108], [120, 36], [216, 62]]) { const r = doRegisto(noCiclo(ARRANQUE_MS + 100, c, l)); assert.equal(r.vazias, 0, `à espera a ${c}×${l}: ${JSON.stringify(r)}`); }
    const { consola, registo, registoInteiro } = estadoDoQuadro(momentoDoCiclo(ms).quadro, { ms }), horas = consola.map(x => x.slice(11, 19));
    assert.deepEqual(horas, [...horas].sort(), 'por ordem');
    assert.ok(registoInteiro.length - registo.length > 40, 'um painel baixo mostra os passos, sem as esperas repetidas');
    const fora = consola.filter(x => /Faltam/.test(x)).map(x => { const [, hh, mm, ss, faltam] = /T(\d+):(\d+):(\d+)\S* Faltam ([\d.]+) minutos/.exec(x); return Math.abs((16 * 3600 + 46 * 60 - hh * 3600 - mm * 60 - ss) / 60 - faltam); });
    assert.ok(fora.length > 50 && fora.every(d => d < 0.1), 'cada linha diz o tempo que faltava a essa hora');
});

test('597: no código não fica nada que acenda ou pinte uma tecla', () => {
    const src = new URL('../src/', import.meta.url);
    for (const f of fs.readdirSync(src).filter(x => x.endsWith('.js'))) assert.doesNotMatch(fs.readFileSync(new URL(f, src), 'utf8'), /TeclaAcesa|FUNDO_DA_CHAVE|estaAcesa/, f);
});
