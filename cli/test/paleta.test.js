import { test } from 'node:test';
import assert from 'node:assert/strict';

const { COMANDOS, EXCLUIDOS, filtrarComandos } = await import('../src/paleta.js');

// D104: a lista é fixa no código e cada script do projeto tem de ser classificado de propósito. R532 (D461): a paleta corre-os todos
// (cli/test/r532-paleta-corre.test.js); aqui fica a pesquisa (D105) e o lugar de cada um.

test('D105: a pesquisa ignora maiúsculas e acentos e procura no nome e na descrição', () => {
    assert.equal(filtrarComandos('').length, COMANDOS.filter(c => c.grupo !== 'desenvolvimento').length);
    assert.deepEqual(filtrarComandos('RELATORIO').map(c => c.nome), ['relatorio']);
    assert.deepEqual(filtrarComandos('relatório').map(c => c.nome), ['relatorio']);
    assert.ok(filtrarComandos('calendário').some(c => c.nome === 'ics'), 'acha pela descrição');
    assert.ok(filtrarComandos('calendario').some(c => c.nome === 'ics'), 'sem acento acha a descrição acentuada');
    assert.ok(filtrarComandos('CALENDARIO').some(c => c.nome === 'ics'), 'maiúsculas e sem acento');
    assert.deepEqual(filtrarComandos('nada-disto-existe'), []);
});

test('D251 e D281, revistas na R532: o ler-plataforma (só leitura do site real) está nas Inscrições, e o medir-espaco no Desenvolvimento', () => {
    assert.equal(COMANDOS.find(c => c.nome === 'ler-plataforma')?.grupo, 'inscricoes');
    assert.equal(COMANDOS.find(c => c.nome === 'medir-espaco')?.grupo, 'desenvolvimento');
    assert.ok(!EXCLUIDOS.includes('ler-plataforma'));
});

test('595: os comandos estão por ordem alfabética; ao escrever, vêm primeiro os que começam assim', () => {
    const nomes = l => l.map(c => c.nome), ordenados = l => [...l].sort((a, b) => (a < b ? -1 : 1));
    assert.deepEqual(nomes(COMANDOS), ordenados(nomes(COMANDOS)));
    assert.deepEqual(nomes(filtrarComandos('', { comDesenvolvimento: true })), ordenados(nomes(COMANDOS)));
    assert.deepEqual(nomes(filtrarComandos('diagnostico')).slice(0, 3), ['diagnostico', 'diagnostico-host', 'enviar-diagnostico']);
    assert.equal(filtrarComandos('estado')[0].nome, 'estado');
    assert.equal(filtrarComandos('limpar')[0].nome, 'limpar');
});
