import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.FORCE_COLOR = '3';
const { render } = await import('ink-testing-library');
const inkReal = await import('ink');
const { credenciaisDoTexto, lerCredenciais, credenciaisCompletas } = await import('../src/credenciais.js');
const { executar, lerArgumentos } = await import('../src/entrada.js');
const { resumoDoEstado } = await import('../src/dados-estado.js');

const semCor = texto => texto.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, '');
const espera = ms => new Promise(resolve => setTimeout(resolve, ms));

// Segredos inventados: nunca podem aparecer em nada que a CLI devolva ou desenhe.
const UTILIZADOR = 'a99999999';
const SEGREDO = 'segredo-inventado-xyz';

test('D106: do texto do .env só saem dois booleanos, nunca os valores', () => {
    const r = credenciaisDoTexto(`INFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS="${SEGREDO}"\nOUTRA=1\n`);
    assert.deepEqual(r, { existe: true, utilizador: true, palavraPasse: true });
    assert.ok(!JSON.stringify(r).includes(SEGREDO) && !JSON.stringify(r).includes(UTILIZADOR));
    assert.equal(credenciaisCompletas(r), true);
});

test('D106: vazio, só espaços e aspas vazias contam como em falta', () => {
    assert.deepEqual(credenciaisDoTexto('INFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=   \n'), { existe: true, utilizador: false, palavraPasse: false });
    assert.deepEqual(credenciaisDoTexto(`INFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS=""\n`), { existe: true, utilizador: true, palavraPasse: false });
    assert.equal(credenciaisCompletas({ existe: true, utilizador: true, palavraPasse: false }), false);
});

test('D106: com o ficheiro vazio, as variáveis do ambiente completam-no (e não se perdem)', () => {
    const r = credenciaisDoTexto('INFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=\n', { INFORESTUDANTE_USER: UTILIZADOR, INFORESTUDANTE_PASS: SEGREDO });
    assert.deepEqual(r, { existe: true, utilizador: true, palavraPasse: true });
});

test('D106: lê o ficheiro, trata a falta do ficheiro e aceita as variáveis do ambiente', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'cli-env-'));
    try {
        writeFileSync(join(pasta, '.env'), `INFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS=${SEGREDO}\n`);
        assert.deepEqual(lerCredenciais(join(pasta, '.env'), {}), { existe: true, utilizador: true, palavraPasse: true });
        assert.deepEqual(lerCredenciais(join(pasta, 'nao-existe'), {}), { existe: false, utilizador: false, palavraPasse: false });
        const doAmbiente = lerCredenciais(join(pasta, 'nao-existe'), { INFORESTUDANTE_USER: UTILIZADOR, INFORESTUDANTE_PASS: SEGREDO });
        assert.equal(credenciaisCompletas(doAmbiente), true, 'o bot também aceita as variáveis do ambiente');
        assert.ok(!JSON.stringify(doAmbiente).includes(SEGREDO));
    } finally { rmSync(pasta, { recursive: true, force: true }); }
});

const props = (colunas, linhas, credenciais) => ({ colunas, linhas, modo: 'simulacao', versao: '2.0.111', credenciais });
const FALTAM = { existe: false, utilizador: false, palavraPasse: false };
const PREENCHIDAS = { existe: true, utilizador: true, palavraPasse: true };

const dados = { erro: null, resumo: resumoDoEstado({ atualizadoEm: '2026-11-28T10:00:00.000Z', ucs: { UC0: { uc: 'UC0', fase: 'pendente', sucesso: false } } }), registo: [] };

class Saida extends EventEmitter {
    constructor() { super(); this.isTTY = true; this.columns = 100; this.rows = 30; this.escrito = ''; }
    write(t, ...r) { this.escrito += t; const cb = r.find(x => typeof x === 'function'); if (cb) cb(); return true; }
    getWindowSize() { return [this.columns, this.rows]; }
}
class Entrada extends EventEmitter {
    constructor() { super(); this.isTTY = true; this.dados = null; }
    escrever(d) { this.dados = d; this.emit('readable'); this.emit('data', d); }
    read() { const d = this.dados; this.dados = null; return d; }
    setEncoding() {} setRawMode() {} resume() {} pause() {} ref() {} unref() {}
}
const corre = async (argv, credenciais) => {
    const stdout = new Saida(), stdin = new Entrada();
    const execucao = executar({ argv, env: {}, stdin, stdout, stderr: new Saida(), sinais: new EventEmitter(), lerDados: () => dados, lerCredenciais: () => credenciais, renderizar: inkReal.render, agora: () => new Date('2026-11-28T10:05:00.000Z'), versao: '2.0.111', intervaloMs: 200 });
    await espera(80);
    const inicio = semCor(stdout.escrito);
    stdin.escrever('\u0003'); await new Promise(r => setTimeout(r, 40)); stdin.escrever('\u0003'); await espera(40);
    stdin.escrever('\r'); await espera(40);
    stdin.escrever('\u0003'); await new Promise(r => setTimeout(r, 40)); stdin.escrever('\u0003');
    await execucao;
    return inicio;
};
