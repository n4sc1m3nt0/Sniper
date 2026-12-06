import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { COMANDOS, EXCLUIDOS, filtrarComandos } = await import('../src/paleta.js');

// D104: a lista é fixa e só tem comandos de leitura; cada script do projeto tem de ser classificado de propósito.
const scripts = Object.keys(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).scripts);
const PERIGOSOS = ['inscrever-agora', 'agendar', 'limpar', 'login-manual', 'capturar', 'ensaio', 'ensaio-caos', 'preflight', 'verificar', 'deriva'];

test('D104: só entram os cinco comandos que não abrem o site nem gravam inscrições, e nenhum dos perigosos', () => {
    assert.deepEqual(COMANDOS.map(c => c.nome).sort(), ['diagnostico', 'diagnostico-host', 'estado', 'ics', 'relatorio']);
    for (const perigoso of PERIGOSOS) assert.ok(!COMANDOS.some(c => c.nome === perigoso), `${perigoso} não pode estar na paleta`);
    for (const c of COMANDOS) {
        assert.ok(scripts.includes(c.nome), `${c.nome} existe em package.json`);
        assert.equal(c.comando, `npm run ${c.nome}`);
        assert.ok(c.descricao.length > 5);
    }
});

test('D104: cada script do package.json está na paleta ou na lista de excluídos (um novo script obriga a decidir)', () => {
    const conhecidos = new Set([...COMANDOS.map(c => c.nome), ...EXCLUIDOS]);
    for (const s of scripts) assert.ok(conhecidos.has(s), `script por classificar: ${s}`);
    for (const perigoso of PERIGOSOS) assert.ok(EXCLUIDOS.includes(perigoso), `${perigoso} está nos excluídos`);
});

test('D105: a pesquisa ignora maiúsculas e acentos e procura no nome e na descrição', () => {
    assert.equal(filtrarComandos('').length, COMANDOS.length);
    assert.deepEqual(filtrarComandos('RELATORIO').map(c => c.nome), ['relatorio']);
    assert.deepEqual(filtrarComandos('relatório').map(c => c.nome), ['relatorio']);
    assert.ok(filtrarComandos('calendário').some(c => c.nome === 'ics'), 'acha pela descrição');
    assert.ok(filtrarComandos('calendario').some(c => c.nome === 'ics'), 'sem acento acha a descrição acentuada');
    assert.ok(filtrarComandos('CALENDARIO').some(c => c.nome === 'ics'), 'maiúsculas e sem acento');
    assert.deepEqual(filtrarComandos('inscrever'), []);
});

test('D251: o ler-plataforma abre o site real (só leitura), por isso fica nos excluídos, como o configurar e o listar', () => {
    assert.ok(EXCLUIDOS.includes('ler-plataforma'));
    assert.ok(!COMANDOS.some(c => c.nome === 'ler-plataforma'));
});

test('D281: o medir-espaco só calcula sobre dados inventados (não abre o site nem grava), mas é uma ferramenta de desenvolvimento: fica nos excluídos, fora da paleta', () => {
    assert.ok(EXCLUIDOS.includes('medir-espaco'));
    assert.ok(!COMANDOS.some(c => c.nome === 'medir-espaco'));
});
