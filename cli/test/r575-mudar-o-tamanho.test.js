import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// R575 (D509): mudar o tamanho da janela com o sniper aberto. O ecrã fica igual ao de uma janela aberta logo com esse tamanho, e nem a meio da mudança se parte uma linha.
process.env.FORCE_COLOR = '0';
const { abrirApp } = await import('./ajudas/terminal.js');
const { renderToString } = await import('ink');
const { PequenoDemais } = await import('../src/pecas.js');
const esperar = ms => new Promise(r => setTimeout(r, ms));
/** Espera até o terminal dizer o que se quer, no máximo dois segundos. */
const ate = async (certo, limite = 2000) => { for (let t = 0; t < limite && !certo(); t += 20) await esperar(20); return certo(); };

test('575: em cada tamanho novo o ecrã fica como o de uma janela aberta com ele, sem linhas partidas pelo caminho', async () => {
    const app = abrirApp(100, 30);
    await ate(() => app.terminal.texto().includes('Hora H'));
    try {
        for (const [c, l] of [[120, 40], [80, 24], [60, 20], [30, 10], [8, 3], [100, 30], [99, 30], [98, 31], [60, 50], [41, 9], [200, 60], [150, 20], [40, 60], [1, 1], [80, 24]]) {
            app.terminal.partidas = 0;
            app.mudar(c, l);
            const nova = abrirApp(c, l);
            try { assert.ok(await ate(() => nova.terminal.texto().trim() !== '' && app.terminal.texto() === nova.terminal.texto()), `${c}×${l}\n${app.terminal.texto()}`); } finally { nova.fechar(); }
            assert.equal(app.terminal.partidas, 0, `${c}×${l}: ${app.terminal.partidas} linhas partidas`);
        }
    } finally { app.fechar(); }
});

test('575: a arrastar a janela, com uma mudança a cada poucos milissegundos, nenhuma linha se parte e o fim está certo', async () => {
    const app = abrirApp(130, 40);
    await ate(() => app.terminal.texto().includes('Hora H'));
    try {
        for (let k = 0; k <= 40; k++) { app.mudar(130 - k * 2, 40 - k % 15); await esperar(5); }
        const nova = abrirApp(50, 30);
        try { assert.ok(await ate(() => nova.terminal.texto().trim() !== '' && app.terminal.texto() === nova.terminal.texto()), app.terminal.texto()); } finally { nova.fechar(); }
        assert.equal(app.terminal.partidas, 0);
    } finally { app.fechar(); }
});

test('575: a pergunta da saída lê-se inteira em qualquer largura onde caibam duas palavras', async () => {
    for (const c of [12, 20, 30, 44, 60, 100]) {
        const app = abrirApp(c, 20);
        try {
            await ate(() => app.terminal.texto().trim() !== '');
            app.carregar('\u0003');
            assert.ok(await ate(() => /Ctrl\+C/u.test(app.terminal.texto().split('\n').at(-1))), `${c}: ${app.terminal.texto()}`);
            const l = app.terminal.texto().split('\n').at(-1);
            assert.ok(!l.includes('…'), `${c}: «${l}»`); assert.match(l, /outra vez|sai/, `${c}: «${l}»`);
        } finally { app.fechar(); }
    }
});

test('575: o aviso dos ecrãs que precisam de mais lugar cabe em qualquer janela e nunca parte uma palavra que lá caiba', () => {
    for (let c = 1; c <= 79; c++) for (const l of [1, 3, 8, 23]) {
        const q = renderToString(h(PequenoDemais, { colunas: c, linhas: l }), { columns: c }), ls = q.split('\n');
        assert.ok(ls.length <= l, `${c}×${l}: ${ls.length} linhas`); assert.ok(ls.every(x => [...x].length <= c), `${c}×${l}`);
        if (c >= 12 && l >= 8) { assert.match(q.replace(/\s+/gu, ' '), /80×24/); assert.equal(new Set(ls.filter(x => x.trim()).map(x => x.search(/\S/u))).size, 1, `${c}×${l}: tudo a começar na mesma coluna`); }
    }
});
