import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

// Decisão 29 (R470, aceite com `ok`): a ajuda («?») dizia «q sair (o bot continua)» mesmo sem nenhum bot a correr. A Beta E1 tinha corrigido só
// o rodapé; a ajuda passa a seguir a mesma regra (o mesmo `botACorrer` do estado; sem o campo, como antes, mostra um bot a correr).
process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { teclasDaAjuda, EcraAjuda } = await import('../src/ecra-ajuda.js');
const { ESTADOS_DEMO } = await import('../src/dados-demo.js');

const semCor = s => s.replace(/\x1b\[[0-9;]*m/g, '');
const vivas = new Set(['?', 'd', '/', 'Ctrl+C', '↑↓']);

test('29: teclasDaAjuda diz «sair» sem bot a correr e «sair (o bot continua)» com ele; por omissão, como antes', () => {
    const q = opcoes => teclasDaAjuda({ teclas: vivas, ...opcoes }).find(([t]) => t === 'Ctrl+C')?.[1];
    assert.equal(q({ botACorrer: false }), 'sair');
    assert.equal(q({ botACorrer: true }), 'sair (o bot continua)');
    assert.equal(q({}), 'sair (o bot continua)');
});

test('29: o ecrã da ajuda, estreito e largo, não diz «o bot continua» sem bot a correr', () => {
    for (const [colunas, linhas] of [[80, 24], [140, 40]]) {
        const quadro = botACorrer => semCor(render(h(EcraAjuda, { modo: 'simulacao', colunas, linhas, teclas: vivas, botACorrer })).lastFrame());
        assert.doesNotMatch(quadro(false), /o bot continua/, `${colunas}x${linhas}`);
        assert.match(quadro(false), /sair/, `${colunas}x${linhas}`);
        assert.match(quadro(true), /o bot continua/, `${colunas}x${linhas}`);
    }
});

test('29: na App, o «?» sem bot a correr não promete que o bot continua; com bot, promete', async () => {
    const { App } = await import('../src/app.js');
    const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));
    for (const [botACorrer, espera] of [[false, false], [true, true]]) {
        const a = render(h(App, { semMovimento: true, ler: () => ({ ...ESTADOS_DEMO[0], botACorrer }), lancarAutopiloto: () => ({ cancelar() {} }) }));
        try {
            await esperar();
            a.stdin.write('?');
            await esperar();
            const q = semCor(a.lastFrame());
            assert.match(q, /fecha a ajuda/, q);
            assert.equal(/o bot continua/.test(q), espera, `botACorrer ${botACorrer}\n${q}`);
        } finally { a.unmount(); }
    }
});
