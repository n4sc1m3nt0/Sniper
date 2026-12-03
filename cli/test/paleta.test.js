import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { readFileSync } from 'node:fs';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const { COMANDOS, EXCLUIDOS, filtrarComandos } = await import('../src/paleta.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;]*m/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Dados inventados.
const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: ['10:00:01 arranque'] };
const props = (colunas, linhas, extra = {}) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.110', dados, ...extra });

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
