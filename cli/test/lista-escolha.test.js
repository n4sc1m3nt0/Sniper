import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';
import { ListaEscolha } from '../src/lista-escolha.js';

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const pausa = () => new Promise(resolve => setTimeout(resolve, 30));
const CIMA = '\u001B[A';
const BAIXO = '\u001B[B';
const ENTER = '\r';
const ESPACO = ' ';

const ITENS = [
    { valor: 'PL9', nome: 'PL9', detalhe: '3 vagas' },
    { valor: 'PL3', nome: 'PL3' },
    { valor: 'PL5', nome: 'PL5' }
];

async function montar(props) {
    const escolhas = [];
    const instancia = render(h(ListaEscolha, { itens: ITENS, onEscolher: valor => escolhas.push(valor), ...props }));
    await pausa();
    return { ...instancia, escolhas };
}

test('lista de escolha: o cursor começa no primeiro item e mostra o detalhe', async () => {
    const { lastFrame } = await montar({});
    const linhas = semCor(lastFrame()).split('\n');
    assert.match(linhas[0], /❯ PL9.*3 vagas/);
    assert.match(linhas[1], /^ {2}PL3/);
});

test('lista de escolha: as setas movem o cursor, sem dar a volta, e Enter escolhe', async () => {
    const { stdin, lastFrame, escolhas } = await montar({});
    stdin.write(CIMA);
    await pausa();
    assert.match(semCor(lastFrame()), /❯ PL9/, 'em cima não passa do primeiro');
    stdin.write(BAIXO);
    await pausa();
    stdin.write(BAIXO);
    await pausa();
    stdin.write(BAIXO);
    await pausa();
    assert.match(semCor(lastFrame()), /❯ PL5/, 'em baixo não passa do último');
    stdin.write(CIMA);
    await pausa();
    stdin.write(ENTER);
    await pausa();
    assert.deepEqual(escolhas, ['PL3']);
});

test('lista de escolha múltipla: o espaço marca e desmarca, e a ordem das marcas é a ordem das opções', async () => {
    const { stdin, lastFrame, escolhas } = await montar({ multipla: true });
    stdin.write(BAIXO);
    stdin.write(BAIXO);
    await pausa();
    stdin.write(ESPACO);
    await pausa();
    stdin.write(CIMA);
    stdin.write(CIMA);
    await pausa();
    stdin.write(ESPACO);
    await pausa();
    const texto = semCor(lastFrame());
    assert.match(texto, /◉ 2 PL9/);
    assert.match(texto, /◉ 1 PL5/);
    assert.match(texto, /○ PL3/);
    stdin.write(ESPACO);
    await pausa();
    assert.match(semCor(lastFrame()), /○ PL9/, 'desmarcar tira a opção');
    stdin.write(ESPACO);
    await pausa();
    stdin.write(ENTER);
    await pausa();
    assert.deepEqual(escolhas, [['PL5', 'PL9']]);
});

test('lista de escolha múltipla: Enter sem nada marcado não entrega nada', async () => {
    const { stdin, escolhas } = await montar({ multipla: true });
    stdin.write(ENTER);
    await pausa();
    assert.deepEqual(escolhas, []);
});

test('lista de escolha: sem itens não rebenta e diz que não há opções', async () => {
    const { stdin, lastFrame, escolhas } = await montar({ itens: [] });
    assert.match(semCor(lastFrame()), /sem opções/i);
    stdin.write(ENTER);
    await pausa();
    assert.deepEqual(escolhas, []);
});
