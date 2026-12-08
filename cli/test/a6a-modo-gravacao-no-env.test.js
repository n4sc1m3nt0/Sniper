import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A6-1 (D209, D318): o único caminho que escreve `DRY_RUN=false` no `.env`. Só com a confirmação (`sim: true`, o «sim» próprio da A6-2), só com um `.env`
// que já tenha conta, e pelo mesmo caminho durável das credenciais. Estes testes só usam pastas temporárias: nada corre o bot, nada grava a sério (regra 1).
const { aplicarModoGravacaoReal, escreverModoGravacaoReal, aplicarModoSimulacao, ErroDeEscrita } = await import('../src/escrever-env.js');
const { modoDeGravacao } = createRequire(import.meta.url)('../../src/modo.js');
// Verificação independente (D112): o que o bot usa de verdade para ler o .env, e a regra do núcleo (D28) sobre o valor.
const dotenv = createRequire(import.meta.url)('../../node_modules/dotenv');

const SEGREDO = 'segredo-inventado-xyz';
const EXEMPLO = `# Configuração\nDRY_RUN=true\nINFORESTUDANTE_USER=a99999999\nINFORESTUDANTE_PASS=${SEGREDO}\n\n# Alertas\nINFORESTUDANTE_HEARTBEAT_API_KEY=chave-inventada\n`;
const pastaTemp = () => mkdtempSync(join(tmpdir(), 'cli-real-'));
const limpar = pasta => rmSync(pasta, { recursive: true, force: true });
/** Um `sistema` que falha se alguém lhe tocar: prova que nada foi escrito. */
const sistemaProibido = chamadas => new Proxy({}, { get: (_, nome) => (...args) => { chamadas.push(String(nome)); throw new Error(`não devia chamar ${String(nome)}`); } });

test('aplicarModoGravacaoReal: muda só a linha do DRY_RUN e deixa o resto byte a byte igual', () => {
    assert.equal(aplicarModoGravacaoReal(EXEMPLO), EXEMPLO.replace('DRY_RUN=true', 'DRY_RUN=false'));
});

test('aplicarModoGravacaoReal: acrescenta a linha que falta e respeita o fim de linha CRLF', () => {
    assert.equal(aplicarModoGravacaoReal('A=1\n'), 'A=1\nDRY_RUN=false\n');
    assert.equal(aplicarModoGravacaoReal('A=1'), 'A=1\nDRY_RUN=false\n');
    assert.equal(aplicarModoGravacaoReal('A=1\r\n'), 'A=1\r\nDRY_RUN=false\r\n');
});

test('aplicarModoGravacaoReal: uma linha comentada não conta e fica como estava', () => {
    const novo = aplicarModoGravacaoReal('# DRY_RUN=true\nA=1\n');
    assert.match(novo, /^# DRY_RUN=true\n/);
    assert.equal(dotenv.parse(novo).DRY_RUN, 'false');
});

test('aplicarModoGravacaoReal: todas as linhas do DRY_RUN passam a false (a última ganharia no dotenv, e uma «true» depois anularia)', () => {
    const novo = aplicarModoGravacaoReal('DRY_RUN=false\nA=1\nexport DRY_RUN = true\n  DRY_RUN=\'true\'\n');
    assert.equal(novo, 'DRY_RUN=false\nA=1\nDRY_RUN=false\nDRY_RUN=false\n');
});

test('D209: seja qual for o valor de antes, o dotenv e o parseEnv leem false, a regra do núcleo grava a sério e as outras variáveis ficam', () => {
    for (const antes of ['true', 'TRUE', ' true ', "'true'", '"true"', '', 'talvez', 'false', '1', 'true # a sério']) {
        const texto = `DRY_RUN=${antes}\nINFORESTUDANTE_PASS=${SEGREDO}\nOUTRA=valor com espaço\n`;
        const novo = aplicarModoGravacaoReal(texto);
        assert.equal(dotenv.parse(novo).DRY_RUN, 'false', `dotenv: ${JSON.stringify(antes)}`);
        assert.equal(parseEnv(novo).DRY_RUN, 'false', `parseEnv: ${JSON.stringify(antes)}`);
        const { simular, explicito } = modoDeGravacao(parseEnv(novo).DRY_RUN);
        assert.deepEqual({ simular, explicito }, { simular: false, explicito: true });
        const { DRY_RUN: _a, ...antesResto } = parseEnv(texto);
        const { DRY_RUN: _b, ...depoisResto } = parseEnv(novo);
        assert.deepEqual(depoisResto, antesResto, 'só o DRY_RUN mudou');
    }
});

test('ida e volta: gravação real e depois simulação deixam o .env como estava (o caminho de volta é o da A4c-1)', () => {
    assert.equal(aplicarModoSimulacao(aplicarModoGravacaoReal(EXEMPLO)), EXEMPLO);
});

test('escreverModoGravacaoReal: com «sim» troca true por false, com permissões 600, sem temporários, sem tocar no resto', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        assert.deepEqual(escreverModoGravacaoReal({ caminho, sim: true }), { mudou: true });
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO.replace('DRY_RUN=true', 'DRY_RUN=false'));
        assert.equal(statSync(caminho).mode & 0o777, 0o600);
        assert.deepEqual(readdirSync(pasta), ['.env']);
    } finally { limpar(pasta); }
});

test('escreverModoGravacaoReal: sem confirmação exata (`sim: true`) não lê nem escreve nada, seja qual for o valor passado', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        for (const sim of [undefined, false, null, 0, 1, 'sim', 'true', 'SIM', {}, [], ' ']) {
            const chamadas = [];
            assert.throws(() => escreverModoGravacaoReal({ caminho, sim, sistema: sistemaProibido(chamadas) }),
                err => err instanceof ErroDeEscrita && err.codigo === 'sem-confirmacao', `sim=${JSON.stringify(sim)}`);
            assert.deepEqual(chamadas, []);
        }
        assert.throws(() => escreverModoGravacaoReal({ caminho }), err => err.codigo === 'sem-confirmacao');
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO);
        assert.deepEqual(readdirSync(pasta), ['.env']);
    } finally { limpar(pasta); }
});

test('escreverModoGravacaoReal: sem .env não cria nenhum (gravar a sério sem conta não faz sentido)', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        assert.throws(() => escreverModoGravacaoReal({ caminho, sim: true }), err => err.codigo === 'sem-env');
        assert.equal(existsSync(caminho), false);
        assert.deepEqual(readdirSync(pasta), []);
    } finally { limpar(pasta); }
});

test('escreverModoGravacaoReal: com o utilizador ou a palavra-passe por preencher recusa e o .env fica como estava', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        for (const texto of ['DRY_RUN=true\n', 'DRY_RUN=true\nINFORESTUDANTE_USER=a99999999\nINFORESTUDANTE_PASS=\n', 'DRY_RUN=true\nINFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=x\n', 'DRY_RUN=true\nINFORESTUDANTE_USER=  \nINFORESTUDANTE_PASS=x\n']) {
            writeFileSync(caminho, texto);
            assert.throws(() => escreverModoGravacaoReal({ caminho, sim: true }), err => err.codigo === 'sem-credenciais', JSON.stringify(texto));
            assert.equal(readFileSync(caminho, 'utf8'), texto);
        }
    } finally { limpar(pasta); }
});

test('escreverModoGravacaoReal: já em false escrito, não escreve nada (o ficheiro nem é tocado)', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        const texto = EXEMPLO.replace('DRY_RUN=true', 'DRY_RUN=false');
        writeFileSync(caminho, texto);
        const chamadas = [];
        assert.deepEqual(escreverModoGravacaoReal({ caminho, sim: true, sistema: sistemaProibido(chamadas) }), { mudou: false });
        assert.deepEqual(chamadas, []);
        assert.equal(readFileSync(caminho, 'utf8'), texto);
    } finally { limpar(pasta); }
});

test('escreverModoGravacaoReal: se o fsync falha o .env fica em simulação, sem temporário, e o erro é só um código (sem a palavra-passe)', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        const sistema = { fsyncSync() { const e = new Error(`falhou ${SEGREDO}`); /** @type {any} */ (e).code = 'ENOSPC'; throw e; } };
        assert.throws(() => escreverModoGravacaoReal({ caminho, sim: true, sistema }), err => err.codigo === 'sem-espaco' && !String(err.message).includes(SEGREDO));
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO);
        assert.deepEqual(readdirSync(pasta), ['.env']);
    } finally { limpar(pasta); }
});

test('escreverModoGravacaoReal: um .env que não se deixa ler dá só um código e nada muda', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        const sistema = { renameSync() { const e = new Error('x'); /** @type {any} */ (e).code = 'EACCES'; throw e; } };
        assert.throws(() => escreverModoGravacaoReal({ caminho, sim: true, sistema }), err => err.codigo === 'sem-permissao');
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO);
        assert.deepEqual(readdirSync(pasta), ['.env']);
    } finally { limpar(pasta); }
});

test('o iA só chega a `false` por este caminho: escrever-env.js tem uma só função que o escreve, e ela é a de gravação real', () => {
    const fonte = readFileSync(new URL('../src/escrever-env.js', import.meta.url), 'utf8');
    const linhasComFalse = fonte.split('\n').filter(l => /DRY_RUN=false/.test(l) && !/^\s*\/\//.test(l) && !/^\s*\*/.test(l));
    assert.equal(linhasComFalse.length, 1, 'uma só linha de código escreve DRY_RUN=false');
    assert.match(fonte, /export function aplicarModoGravacaoReal/);
});
