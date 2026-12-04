import { test } from 'node:test';
import assert from 'node:assert/strict';

// R201 (U3a, D193): as regras puras de colar e de editar um campo de uma linha. Valores inventados.
const m = await import('../src/campo-texto.js');

test('colado no utilizador: sem mudanças de linha, sem controlos e sem espaços nas pontas', () => {
    assert.equal(m.limparColadoVisivel('a99999999\n'), 'a99999999');
    assert.equal(m.limparColadoVisivel('  a99999999 \r\n'), 'a99999999');
    assert.equal(m.limparColadoVisivel('a99\u0000\u001B[31m999\t\u007F'), 'a99[31m999', 'os controlos saem; o texto à volta fica');
    assert.equal(m.limparColadoVisivel('a99\n999'), 'a99999');
    assert.equal(m.limparColadoVisivel('\n \n'), '', 'só espaços e linhas dá vazio');
});

test('colado na palavra-passe: sai só UMA mudança de linha do fim; espaços e o resto contam', () => {
    assert.equal(m.limparColadoSegredo('segredo\n'), 'segredo');
    assert.equal(m.limparColadoSegredo('segredo\r\n'), 'segredo');
    assert.equal(m.limparColadoSegredo('segredo\r'), 'segredo');
    assert.equal(m.limparColadoSegredo(' se gre do \n'), ' se gre do ', 'os espaços nas pontas e dentro contam');
    assert.equal(m.limparColadoSegredo('segredo\n\n'), 'segredo\n', 'só uma: a outra o escritor do .env recusa com o motivo');
    assert.equal(m.limparColadoSegredo('se\ngredo'), 'se\ngredo', 'no meio fica, para o escritor dizer o motivo');
});

test('editar: inserir, apagar antes do cursor, mover, Ctrl+U e Ctrl+W', () => {
    let e = m.vazio();
    e = m.inserir(e, 'abc def');
    assert.deepEqual(e, { t: 'abc def', c: 7 });
    e = m.mover(e, -4);
    assert.deepEqual(e, { t: 'abc def', c: 3 });
    e = m.inserir(e, 'X');
    assert.deepEqual(e, { t: 'abcX def', c: 4 });
    e = m.apagarAntes(e);
    assert.deepEqual(e, { t: 'abc def', c: 3 });
    assert.deepEqual(m.apagarAntes({ t: 'abc', c: 0 }), { t: 'abc', c: 0 }, 'no início não apaga');
    assert.deepEqual(m.mover({ t: 'abc', c: 3 }, 5), { t: 'abc', c: 3 }, 'não passa do fim');
    assert.deepEqual(m.mover({ t: 'abc', c: 0 }, -5), { t: 'abc', c: 0 }, 'não passa do início');
    assert.deepEqual(m.apagarAteInicio({ t: 'abc def', c: 3 }), { t: ' def', c: 0 }, 'Ctrl+U apaga o que está antes do cursor');
    assert.deepEqual(m.apagarPalavra({ t: 'abc def', c: 7 }), { t: 'abc ', c: 4 }, 'Ctrl+W apaga a palavra antes do cursor');
    assert.deepEqual(m.apagarPalavra({ t: 'abc def  ', c: 9 }), { t: 'abc ', c: 4 }, 'e os espaços que a seguem');
    assert.deepEqual(m.apagarPalavra({ t: 'abc def', c: 4 }), { t: 'def', c: 0 });
    assert.deepEqual(m.apagarPalavra({ t: 'abc', c: 0 }), { t: 'abc', c: 0 });
});
