import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { render } from 'ink-testing-library';

// R532 (D461, o dono: «Quero a paleta a correr os comandos todos»): a paleta corre os comandos, todos os do package.json menos os que
// não se podem correr de dentro do sniper (o próprio sniper e a reinstalação das dependências dele). Substitui a D103.
const { COMANDOS, EXCLUIDOS, GRUPOS, filtrarComandos, lerPesquisa } = await import('../src/paleta.js');
const { reduzirPaleta, PALETA_VAZIA, EcraPaleta, linhaDoComando } = await import('../src/ecra-paleta.js');
const { executar } = await import('../src/entrada.js');

const scripts = Object.keys(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).scripts);
const tecla = (t, chave = {}) => ({ tecla: t, chave });
const ENTER = tecla('', { return: true });
const semCor = t => String(t).replace(/\u001B\[[0-9;]*m/g, '');

test('532: a paleta tem todos os scripts do package.json, menos o próprio sniper e o postinstall; cada um com grupo e descrição', () => {
    assert.deepEqual([...EXCLUIDOS].sort(), ['cli', 'postinstall']);
    const nomes = COMANDOS.map(c => c.nome);
    for (const s of scripts) assert.ok(nomes.includes(s) || EXCLUIDOS.includes(s), `script por classificar: ${s}`);
    for (const c of COMANDOS) {
        assert.ok(c.interno ? !scripts.includes(c.nome) && c.comando === `/${c.nome}` : scripts.includes(c.nome), `${c.nome} existe no package.json`); // R577: o /demo é do próprio sniper
        assert.ok(GRUPOS[c.grupo], c.nome);
        assert.ok(c.descricao.length > 10, c.nome);
    }
    for (const n of ['atualizar', 'entrar', 'enviar-diagnostico', 'inscrever-agora', 'agendar', 'estado']) assert.ok(nomes.includes(n), n);
});

test('532: os que gravam inscrições, armam a gravação ou publicam pedem confirmação', () => {
    const comCuidado = COMANDOS.filter(c => c.cuidado).map(c => c.nome).sort();
    assert.deepEqual(comCuidado, ['agendar', 'avisar-versao', 'caca', 'inscrever-agora', 'lancar']); // R533: o avisar-versao envia emails a sério
});

test('532: os de desenvolvimento só aparecem na cópia do git', () => {
    assert.ok(!filtrarComandos('').some(c => c.grupo === 'desenvolvimento'));
    assert.ok(filtrarComandos('', { comDesenvolvimento: true }).some(c => c.nome === 'check'));
    assert.deepEqual(filtrarComandos('lancar'), []);
});

test('532: depois do nome exato de um comando, o resto são os argumentos dele', () => {
    assert.deepEqual(lerPesquisa('limpar --confirmar'), { filtro: 'limpar', nome: 'limpar', argumentos: ['--confirmar'] });
    assert.deepEqual(lerPesquisa('diag rede'), { filtro: 'diag rede', nome: null, argumentos: [] });
    assert.deepEqual(filtrarComandos('entrar --canal nightly').map(c => c.nome), ['entrar']);
    assert.equal(linhaDoComando('entrar', ['--canal', 'nightly']), 'npm run entrar -- --canal nightly');
    assert.equal(linhaDoComando('estado'), 'npm run estado');
});

test('532: o Enter pede o comando; com cuidado, só o segundo Enter, e mexer na escolha desiste', () => {
    const estado = { ...PALETA_VAZIA, texto: 'estado', cursor: 6 };
    assert.deepEqual(reduzirPaleta(estado, ENTER).correr, { nome: 'estado', argumentos: [] });
    const agora = { ...PALETA_VAZIA, texto: 'inscrever-agora', cursor: 15 };
    const primeiro = reduzirPaleta(agora, ENTER);
    assert.equal(primeiro.correr, null);
    assert.equal(primeiro.confirmar, 'inscrever-agora');
    assert.deepEqual(reduzirPaleta(primeiro, ENTER).correr, { nome: 'inscrever-agora', argumentos: [] });
    assert.equal(reduzirPaleta(primeiro, tecla('', { downArrow: true })).confirmar, null);
    assert.equal(reduzirPaleta(primeiro, tecla('x')).confirmar, null);
    assert.deepEqual(reduzirPaleta({ ...PALETA_VAZIA, texto: 'limpar --confirmar' }, ENTER).correr, { nome: 'limpar', argumentos: ['--confirmar'] });
    assert.equal(reduzirPaleta({ ...PALETA_VAZIA, texto: 'zzz' }, ENTER).correr ?? null, null, 'sem resultados, nada corre');
});

test('532: o ecrã diz que o Enter corre, mostra o aviso à espera do segundo Enter, e já não diz que nunca corre', () => {
    const { lastFrame, rerender, unmount } = render(h(EcraPaleta, { modo: 'simulacao', paleta: { ...PALETA_VAZIA, texto: 'estado', cursor: 6 }, colunas: 130, linhas: 30 }));
    const ecra = semCor(lastFrame());
    assert.match(ecra, /Enter corre/);
    assert.doesNotMatch(ecra, /nunca os corre|noutro terminal/);
    rerender(h(EcraPaleta, { modo: 'simulacao', paleta: { ...PALETA_VAZIA, texto: 'inscrever-agora', cursor: 15, confirmar: 'inscrever-agora' }, colunas: 130, linhas: 30 }));
    assert.match(semCor(lastFrame()).replace(/\s+/g, ' '), /Enter outra vez corre.*/);
    unmount();
});

test('532: o atualizar, aberto pela paleta, escreve a pasta nova no ficheiro que o sniper lhe deu; corrido à mão, não escreve nada', async () => {
    const { createRequire } = await import('node:module');
    const { dizerAPastaNova } = createRequire(import.meta.url)('../../scripts/atualizar.js');
    const tmp = mkdtempSync(join(tmpdir(), 'sniper-r532-at-'));
    const ficheiro = join(tmp, 'pasta');
    assert.equal(dizerAPastaNova({ destino: '/x/sniper-novo' }, {}), false);
    assert.equal(existsSync(ficheiro), false);
    assert.equal(dizerAPastaNova({}, { SNIPER_NOVA_PASTA_EM: ficheiro }), false);
    assert.equal(existsSync(ficheiro), false);
    assert.equal(dizerAPastaNova({ destino: '/x/sniper-novo' }, { SNIPER_NOVA_PASTA_EM: ficheiro }), true);
    assert.equal(readFileSync(ficheiro, 'utf8'), '/x/sniper-novo');
});

