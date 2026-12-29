// R348 (A9, D315): a ajuda `?` diz que o iA é o caminho principal; a linha da tecla `i` já não o apresenta como «autopiloto» opcional que só lê a lista.
process.env.FORCE_COLOR = '3';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

const { render } = await import('ink-testing-library');
const { EcraAjuda } = await import('../src/ecra-ajuda.js');
const { TECLAS_VIVAS } = await import('../src/app.js');

const VIVAS = new Set([...TECLAS_VIVAS, 'e', 'i', 't', 'a', 'c']);
const SEM_ESCAPES = t => t.replace(/\u001B\[[0-9;]*m/g, '');
const quadro = (colunas, linhas) => SEM_ESCAPES(render(h(EcraAjuda, { modo: 'simulacao', hora: '09:00:00', colunas, linhas, teclas: VIVAS })).lastFrame());

test('a linha da tecla `i` diz que o iA é o caminho principal, nas duas disposições', () => {
    for (const [colunas, linhas] of [[80, 24], [120, 36]]) {
        const q = quadro(colunas, linhas);
        assert.ok(/iA \(caminho(?: principal|\s*│)/.test(q), `${colunas}×${linhas}: a linha da tecla i não diz «iA (caminho principal»`);
    }
});

test('a ajuda já não chama «autopiloto» ao iA nem diz que só lê a lista de UCs', () => {
    for (const [colunas, linhas] of [[80, 24], [120, 36]]) {
        const q = quadro(colunas, linhas);
        assert.ok(!/autopiloto \(lê/.test(q), `${colunas}×${linhas}: ainda diz «autopiloto (lê a lista de UCs)»`);
    }
});
