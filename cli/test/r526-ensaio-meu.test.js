import { test } from 'node:test';
import assert from 'node:assert/strict';

// R526 (item 7): `sniper ensaio` corre o ensaio com as tuas UCs (src/ensaioCaos.js --meu) e não leva opções.
const { lerArgumentos, executar } = await import('../src/entrada.js');
const { textoDeAjudaDaLinha } = await import('../src/ajuda-da-linha.js');

test('526: sniper ensaio é um subcomando sozinho', () => {
    assert.equal(lerArgumentos(['ensaio']).ensaioMeu, true);
    assert.match(lerArgumentos(['ensaio', '--x']).erro, /não leva opções/);
    assert.equal(lerArgumentos([]).ensaioMeu, false);
});

test('526: executar corre o ensaio antes de desenhar e devolve o código dele; a ajuda fala dele', async () => {
    let corridas = 0;
    const codigo = await executar({ argv: ['ensaio'], correrEnsaioMeu: () => { corridas++; return 3; }, renderizar: () => { throw new Error('não desenha'); } });
    assert.equal(codigo, 3);
    assert.equal(corridas, 1);
    assert.match(textoDeAjudaDaLinha('darwin'), /ensaia o dia D com as tuas UCs/);
});
