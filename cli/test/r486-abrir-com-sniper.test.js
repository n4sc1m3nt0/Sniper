// R486 (D406): os textos da CLI dizem para abrir o sniper com `sniper` (o comando da R484, D405).
// No Windows não há o comando (scripts/instalar-comando.js), por isso lá continuam a dizer `npm run cli`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { comandoParaAbrir } from '../src/como-abrir.js';
import { mensagemSemDependencias } from '../src/carregar-entrada.js';
import { textoDeAjudaDaLinha } from '../src/ajuda-da-linha.js';
import { proximaAcao } from '../src/resumo-ao-sair.js';

const SEM_TURMAS = { dados: { erro: null, resumo: { total: 0, itens: [], incertas: [] } }, modo: 'simulacao', caminhoRegisto: 'x', semTurmas: true };

test('R486: no macOS e no Linux abre-se com `sniper`; no Windows, com `npm run cli`', () => {
    assert.equal(comandoParaAbrir('darwin'), 'sniper');
    assert.equal(comandoParaAbrir('linux'), 'sniper');
    assert.equal(comandoParaAbrir('win32'), 'npm run cli');
});

test('R486: sem as dependências, diz para voltar a abrir com `sniper` (no Windows, `npm run cli`)', () => {
    assert.match(mensagemSemDependencias('darwin'), /corre `npm install` e volta a abrir com `sniper`\.\n$/);
    assert.match(mensagemSemDependencias('win32'), /volta a abrir com `npm run cli`\.\n$/);
});

test('R486: o `--help` mostra `sniper [opções]`, sem o `--` do npm', () => {
    assert.match(textoDeAjudaDaLinha('darwin'), /^Uso: sniper \[opções\]$/m);
    assert.match(textoDeAjudaDaLinha('win32'), /^Uso: npm run cli -- \[opções\]$/m);
});

test('R486: o resumo ao sair, sem turmas, diz para abrir o sniper com `sniper`', () => {
    assert.match(proximaAcao({ ...SEM_TURMAS, plataforma: 'darwin' }), /^abrir o sniper \(sniper\) e carregar em i/);
    assert.match(proximaAcao({ ...SEM_TURMAS, plataforma: 'win32' }), /^abrir o sniper \(npm run cli\) e carregar em i/);
});

test('R486: nenhum texto da CLI escreve `npm run cli` à mão (só o como-abrir.js o sabe)', () => {
    const pasta = new URL('../src/', import.meta.url);
    const comTexto = readdirSync(pasta)
        .filter(nome => nome.endsWith('.js') && nome !== 'como-abrir.js')
        .filter(nome => readFileSync(new URL(nome, pasta), 'utf8').split('\n').some(linha => !/^\s*(\/\/|\*|\/\*)/.test(linha) && linha.includes('npm run cli')));
    assert.deepEqual(comTexto, []);
});
