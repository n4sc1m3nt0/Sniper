import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A4c-1 (D322): o iA só escreve `DRY_RUN=true` no `.env`; passar a `false` é a A6, com «sim» próprio. Este módulo nunca tem como escrever `false`.
const { aplicarModoSimulacao, escreverModoSimulacao } = await import('../src/escrever-env.js');
const { modoDeGravacao } = createRequire(import.meta.url)('../../src/modo.js');
// Verificação independente (D112): o que o bot usa de verdade para ler o .env, e a regra do núcleo (D28) sobre o valor.
const dotenv = createRequire(import.meta.url)('../../node_modules/dotenv');

const SEGREDO = 'segredo-inventado-xyz';
const EXEMPLO = `# Configuração\nDRY_RUN=false\nINFORESTUDANTE_USER=a99999999\nINFORESTUDANTE_PASS=${SEGREDO}\n\n# Alertas\nINFORESTUDANTE_HEARTBEAT_API_KEY=chave-inventada\n`;
const pastaTemp = () => mkdtempSync(join(tmpdir(), 'cli-modo-'));
const limpar = pasta => rmSync(pasta, { recursive: true, force: true });

test('aplicarModoSimulacao: muda só a linha do DRY_RUN e deixa o resto byte a byte igual', () => {
    assert.equal(aplicarModoSimulacao(EXEMPLO), EXEMPLO.replace('DRY_RUN=false', 'DRY_RUN=true'));
});

test('aplicarModoSimulacao: acrescenta a linha que falta e respeita o fim de linha CRLF', () => {
    assert.equal(aplicarModoSimulacao(''), 'DRY_RUN=true\n');
    assert.equal(aplicarModoSimulacao('A=1\n'), 'A=1\nDRY_RUN=true\n');
    assert.equal(aplicarModoSimulacao('A=1'), 'A=1\nDRY_RUN=true\n');
    assert.equal(aplicarModoSimulacao('A=1\r\n'), 'A=1\r\nDRY_RUN=true\r\n');
});

test('aplicarModoSimulacao: uma linha comentada não conta e fica como estava', () => {
    const novo = aplicarModoSimulacao('# DRY_RUN=false\nA=1\n');
    assert.match(novo, /^# DRY_RUN=false\n/);
    assert.equal(dotenv.parse(novo).DRY_RUN, 'true');
});

test('aplicarModoSimulacao: todas as linhas do DRY_RUN passam a true (a última ganharia no dotenv)', () => {
    const novo = aplicarModoSimulacao('DRY_RUN=true\nA=1\nexport DRY_RUN = false\n  DRY_RUN=\'false\'\n');
    assert.equal(novo, 'DRY_RUN=true\nA=1\nDRY_RUN=true\nDRY_RUN=true\n');
});

test('D322: seja qual for o valor de antes, o dotenv e o parseEnv leem true, a regra do núcleo simula e as outras variáveis ficam', () => {
    for (const antes of ['false', 'FALSE', ' false ', "'false'", '"false"', '', 'talvez', 'true', '0', 'false # a sério']) {
        const texto = `DRY_RUN=${antes}\nINFORESTUDANTE_PASS=${SEGREDO}\nOUTRA=valor com espaço\n`;
        const novo = aplicarModoSimulacao(texto);
        assert.equal(dotenv.parse(novo).DRY_RUN, 'true', `dotenv: ${JSON.stringify(antes)}`);
        assert.equal(parseEnv(novo).DRY_RUN, 'true', `parseEnv: ${JSON.stringify(antes)}`);
        const { simular, explicito } = modoDeGravacao(parseEnv(novo).DRY_RUN);
        assert.deepEqual({ simular, explicito }, { simular: true, explicito: true });
        const { DRY_RUN: _a, ...antesResto } = parseEnv(texto);
        const { DRY_RUN: _b, ...depoisResto } = parseEnv(novo);
        assert.deepEqual(depoisResto, antesResto, 'só o DRY_RUN mudou');
        assert.doesNotMatch(novo, /DRY_RUN\s*=\s*['"]?false/i, 'nunca escreve false');
    }
});

test('escreverModoSimulacao: troca false por true, com permissões 600, sem temporários, sem tocar no resto', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        const r = escreverModoSimulacao({ caminho });
        assert.deepEqual(r, { criado: false, mudou: true });
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO.replace('DRY_RUN=false', 'DRY_RUN=true'));
        assert.equal(statSync(caminho).mode & 0o777, 0o600);
        assert.deepEqual(readdirSync(pasta), ['.env']);
    } finally { limpar(pasta); }
});

test('escreverModoSimulacao: já em true escrito, não escreve nada (o ficheiro nem é tocado)', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, 'DRY_RUN=true\nA=1\n');
        const chamadas = [];
        const sistema = new Proxy({}, { get: (_, nome) => (...args) => { chamadas.push(String(nome)); throw new Error(`não devia chamar ${String(nome)}`); } });
        assert.deepEqual(escreverModoSimulacao({ caminho, sistema }), { criado: false, mudou: false });
        assert.deepEqual(chamadas, []);
        assert.equal(readFileSync(caminho, 'utf8'), 'DRY_RUN=true\nA=1\n');
    } finally { limpar(pasta); }
});

test('escreverModoSimulacao: sem .env cria um só com DRY_RUN=true (600)', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        assert.deepEqual(escreverModoSimulacao({ caminho }), { criado: true, mudou: true });
        assert.equal(readFileSync(caminho, 'utf8'), 'DRY_RUN=true\n');
        assert.equal(statSync(caminho).mode & 0o777, 0o600);
    } finally { limpar(pasta); }
});

test('escreverModoSimulacao: se o fsync falha o .env fica como estava, sem temporário, e o erro é só um código', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        const sistema = { fsyncSync() { const e = new Error(`falhou ${SEGREDO}`); /** @type {any} */ (e).code = 'ENOSPC'; throw e; } };
        assert.throws(() => escreverModoSimulacao({ caminho, sistema }), err => err.codigo === 'sem-espaco' && !String(err.message).includes(SEGREDO));
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO);
        assert.deepEqual(readdirSync(pasta), ['.env']);
    } finally { limpar(pasta); }
});

test('escreverModoSimulacao: um .env ilegível dá só um código e não cria nada', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        const sistema = { renameSync() { const e = new Error('x'); /** @type {any} */ (e).code = 'EACCES'; throw e; } };
        assert.throws(() => escreverModoSimulacao({ caminho, sistema }), err => err.codigo === 'sem-permissao');
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO);
        assert.equal(existsSync(join(pasta, '.env.tmp')), false);
        assert.deepEqual(readdirSync(pasta), ['.env']);
    } finally { limpar(pasta); }
});
