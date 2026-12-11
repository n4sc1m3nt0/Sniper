// R269 (U13b, 1.ª fatia, D265): o iA escreve-se na cor do iA nos rodapés (o do estado e o da ajuda e dos detalhes) e na linha da tecla `i` da ajuda.
// A tecla `i` continua na cor de marca, como as outras; só o nome (o iA) é laranja, e nenhum outro nome do rodapé o é.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

const { render } = await import('ink-testing-library');
const { ASPETO } = await import('../src/aspeto.js');
const { EcraEstado, TECLAS_VIVAS } = await import('../src/app.js');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { EcraDetalhes } = await import('../src/ecra-detalhes.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 't', 'a', 'c']);

/** As células (letra e cor de primeiro plano r,g,b) de uma linha de um quadro com cores de 24 bits. */
function celulas(linha) {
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
}
const texto = cs => cs.map(x => x.c).join('');

/** Na linha, o «iA» do rodapé: as duas letras na cor do iA e a tecla `i` (duas casas antes) na cor de marca. */
function conferirRodape(linha, nome) {
    const cs = celulas(linha);
    const t = texto(cs);
    const k = t.indexOf('i iA');
    assert.ok(k >= 0, `${nome}: sem «i iA» em «${t.trim()}»`);
    assert.equal(cs[k].fg, rgb(ASPETO.marca), `${nome}: a tecla i`);
    assert.equal(cs[k + 2].fg, rgb(ASPETO.ia), `${nome}: o i do iA`);
    assert.equal(cs[k + 3].fg, rgb(ASPETO.ia), `${nome}: o A do iA`);
    const outros = cs.filter((x, i) => x.c.trim() && (i < k || i > k + 3));
    assert.ok(outros.every(x => x.fg !== rgb(ASPETO.ia)), `${nome}: o laranja só no iA`);
}
const ultimaLinha = quadro => quadro.split('\n').at(-1);

test('o rodapé do estado escreve o iA na cor do iA (80×24 e largo)', () => {
    const estado = ESTADOS_DEMO.find(e => !e.janela);
    for (const [colunas, linhas] of [[80, 24], [120, 36]]) {
        const quadro = render(h(EcraEstado, { estado, vivas: VIVAS, colunas, linhas })).lastFrame();
        conferirRodape(ultimaLinha(quadro), `estado ${colunas}×${linhas}`);
    }
});

test('o rodapé da ajuda e o dos detalhes escrevem o iA na cor do iA', () => {
    const estado = ESTADOS_DEMO.find(e => !e.janela);
    const ajuda = render(h(EcraAjuda, { modo: 'simulacao', hora: '09:00:00', colunas: 120, linhas: 36, teclas: VIVAS })).lastFrame();
    conferirRodape(ultimaLinha(ajuda), 'ajuda');
    const detalhes = render(h(EcraDetalhes, { estado, vivas: VIVAS, colunas: 120, linhas: 36 })).lastFrame();
    conferirRodape(ultimaLinha(detalhes), 'detalhes');
});

test('a linha da tecla `i` na ajuda tem o nome na cor do iA, nas duas disposições', () => {
    for (const [colunas, linhas] of [[80, 24], [120, 36]]) {
        const quadro = render(h(EcraAjuda, { modo: 'simulacao', hora: '09:00:00', colunas, linhas, teclas: VIVAS })).lastFrame();
        const linha = quadro.split('\n').find(l => celulas(l).map(x => x.c).join('').includes('iA (caminho'));
        assert.ok(linha, `${colunas}×${linhas}: sem a linha do iA`);
        const cs = celulas(linha);
        const k = texto(cs).indexOf('iA (caminho');
        const resto = cs.slice(k, k + 'iA (caminho principal)'.length).filter(x => x.c.trim()); // só o nome (C5.5n: no desenho compacto a tecla `c` vai ao lado; no painel largo a frase quebra linha e a que sobra fica na linha de baixo)
        assert.ok(resto.length >= 'iA(caminho'.length);
        assert.ok(resto.every(x => x.fg === rgb(ASPETO.ia)), `${colunas}×${linhas}: ${JSON.stringify(resto.filter(x => x.fg !== rgb(ASPETO.ia)).slice(0, 3))}`);
        assert.ok(cs.slice(0, k).filter(x => x.c.trim()).every(x => x.fg !== rgb(ASPETO.ia)), `${colunas}×${linhas}: o laranja fora do nome`);
    }
});
