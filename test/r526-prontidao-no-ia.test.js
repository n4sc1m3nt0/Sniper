'use strict';
// R526 (item 8): depois do «sim» do iA, a prontidão do dia D. O `--prontidao` do autopiloto corre a mesma avaliação do `npm run prontidao`
// (sem login, sem browser) e escreve-a em linhas que a CLI lê: «PRONTIDAO veredicto avisos», «ITEM estado título: detalhe», «FAZER passo».
const test = require('node:test');
const assert = require('node:assert/strict');
const { linhasDaProntidao } = require('../src/prontidao-cli');

test('526: as linhas da prontidão: o veredicto, um item por linha e o que fazer só nos que não estão verdes', () => {
    const linhas = linhasDaProntidao({ veredicto: 'incompleto', avisos: 1, itens: [
        { titulo: 'Relógio', estado: 'verde', detalhe: 'certo', fazer: 'nada' },
        { titulo: 'Sessão', estado: 'por-ver', detalhe: 'ainda não\nfoi visto', fazer: 'corre npm run preflight' }
    ] });
    assert.deepEqual(linhas, ['PRONTIDAO incompleto 1', 'ITEM verde Relógio: certo', 'ITEM por-ver Sessão: ainda não foi visto', 'FAZER corre npm run preflight']);
});

test('526: o --prontidao corre antes das credenciais e do browser', () => {
    const fonte = require('node:fs').readFileSync(require.resolve('../src/autopiloto-cli.js'), 'utf8');
    const i = fonte.indexOf("argv.includes('--prontidao')");
    assert.ok(i > 0, 'falta o --prontidao');
    assert.ok(i < fonte.indexOf('INFORESTUDANTE_USER') && i < fonte.indexOf('chromium.launch'), 'tem de vir antes das credenciais e do browser');
});
