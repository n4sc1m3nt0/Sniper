import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { aplicarCredenciais, escreverCredenciais } = await import('../src/escrever-env.js');
// Verificação independente (D112): o que o bot usa de verdade para ler o .env, não o código que o escreveu.
const dotenv = createRequire(import.meta.url)('../../node_modules/dotenv');

// Valores inventados.
const UTILIZADOR = 'a99999999';
const SEGREDO = 'segredo-inventado-xyz';
const EXEMPLO = '# Configuração\nDRY_RUN=true\nINFORESTUDANTE_USER=\nINFORESTUDANTE_PASS=\n\n# Alertas\nINFORESTUDANTE_HEARTBEAT_API_KEY=chave-inventada\n';
const pastaTemp = () => mkdtempSync(join(tmpdir(), 'cli-escrita-'));
const limpar = pasta => rmSync(pasta, { recursive: true, force: true });

test('aplicarCredenciais: muda só as duas linhas e deixa o resto byte a byte igual', () => {
    const novo = aplicarCredenciais(EXEMPLO, { utilizador: UTILIZADOR, palavraPasse: SEGREDO });
    assert.equal(novo, `# Configuração\nDRY_RUN=true\nINFORESTUDANTE_USER=${UTILIZADOR}\nINFORESTUDANTE_PASS=${SEGREDO}\n\n# Alertas\nINFORESTUDANTE_HEARTBEAT_API_KEY=chave-inventada\n`);
});

test('aplicarCredenciais: acrescenta as linhas que faltam e respeita o fim de linha CRLF', () => {
    const novo = aplicarCredenciais('DRY_RUN=true\r\n', { utilizador: UTILIZADOR, palavraPasse: SEGREDO });
    assert.equal(novo, `DRY_RUN=true\r\nINFORESTUDANTE_USER=${UTILIZADOR}\r\nINFORESTUDANTE_PASS=${SEGREDO}\r\n`);
    assert.equal(aplicarCredenciais('', { utilizador: 'u', palavraPasse: 'p' }), 'INFORESTUDANTE_USER=u\nINFORESTUDANTE_PASS=p\n');
});

test('aplicarCredenciais: uma linha comentada não conta e vira linha nova', () => {
    const novo = aplicarCredenciais('# INFORESTUDANTE_PASS=antiga\n', { utilizador: 'u', palavraPasse: 'p' });
    assert.match(novo, /^# INFORESTUDANTE_PASS=antiga\n/);
    assert.deepEqual(dotenv.parse(novo), { INFORESTUDANTE_USER: 'u', INFORESTUDANTE_PASS: 'p' });
});

const DIFICEIS = ['com espaço', 'tem#cardinal', 'tem=igual', "plica'simples", 'aspas"duplas', 'cifrao$HOME', 'barra\\invertida', `mistura'"x`, '  espaços nas pontas  ', 'ação-ç-ü'];
test('D112: o dotenv do bot e o parseEnv do Node leem de volta exatamente o que se escreveu', () => {
    for (const palavraPasse of DIFICEIS) {
        const texto = aplicarCredenciais(EXEMPLO, { utilizador: UTILIZADOR, palavraPasse });
        assert.equal(dotenv.parse(texto).INFORESTUDANTE_PASS, palavraPasse, `dotenv: ${JSON.stringify(palavraPasse)}`);
        assert.equal(parseEnv(texto).INFORESTUDANTE_PASS, palavraPasse, `parseEnv: ${JSON.stringify(palavraPasse)}`);
        assert.equal(dotenv.parse(texto).INFORESTUDANTE_HEARTBEAT_API_KEY, 'chave-inventada', 'as outras variáveis ficam');
        assert.equal(dotenv.parse(texto).DRY_RUN, 'true');
    }
});

test('aplicarCredenciais: recusa vazio e quebras de linha, e nunca põe o valor na mensagem', () => {
    for (const mau of ['', '   ', 'a\nb', 'a\rb', 'a\u0000b']) {
        assert.throws(() => aplicarCredenciais(EXEMPLO, { utilizador: UTILIZADOR, palavraPasse: mau }), err => err.codigo === 'valor-invalido' && !String(err.message).includes(mau.trim() || '@@'));
    }
    assert.throws(() => aplicarCredenciais(EXEMPLO, { utilizador: 'a\nb', palavraPasse: 'p' }), err => err.codigo === 'valor-invalido');
    assert.throws(() => aplicarCredenciais(EXEMPLO, { utilizador: 'u', palavraPasse: `a'"\`b` }), err => err.codigo === 'valor-invalido', 'sem forma segura de guardar');
});

test('escreverCredenciais: escreve, com permissões 600, sem ficheiros temporários, e o dotenv lê-o', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        const r = escreverCredenciais({ caminho, utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: false });
        assert.deepEqual(r, { criado: false });
        assert.deepEqual(readdirSync(pasta), ['.env'], 'nenhum temporário ficou');
        if (process.platform !== 'win32') assert.equal(statSync(caminho).mode & 0o777, 0o600, 'só o dono lê e escreve');
        const lido = dotenv.parse(readFileSync(caminho));
        assert.equal(lido.INFORESTUDANTE_USER, UTILIZADOR);
        assert.equal(lido.INFORESTUDANTE_PASS, SEGREDO);
        assert.equal(lido.INFORESTUDANTE_HEARTBEAT_API_KEY, 'chave-inventada');
        assert.equal(readFileSync(caminho, 'utf8').split('\n').filter(l => l.startsWith('#')).join('|'), '# Configuração|# Alertas');
    } finally { limpar(pasta); }
});

test('escreverCredenciais: sem .env cria-o a partir do modelo, também com 600', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        const r = escreverCredenciais({ caminho, utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: false, modelo: EXEMPLO });
        assert.deepEqual(r, { criado: true });
        const lido = dotenv.parse(readFileSync(caminho));
        assert.deepEqual(Object.keys(lido).sort(), ['DRY_RUN', 'INFORESTUDANTE_HEARTBEAT_API_KEY', 'INFORESTUDANTE_PASS', 'INFORESTUDANTE_USER']);
        if (process.platform !== 'win32') assert.equal(statSync(caminho).mode & 0o777, 0o600);
    } finally { limpar(pasta); }
});

test('D110: nunca substitui um valor preenchido sem o pedido explícito, e o ficheiro fica intacto', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        const original = EXEMPLO.replace('INFORESTUDANTE_PASS=', 'INFORESTUDANTE_PASS=antiga-inventada');
        writeFileSync(caminho, original);
        assert.throws(() => escreverCredenciais({ caminho, utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: false }), err => err.codigo === 'ja-preenchida');
        assert.equal(readFileSync(caminho, 'utf8'), original, 'nada mudou');
        escreverCredenciais({ caminho, utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: true });
        assert.equal(dotenv.parse(readFileSync(caminho)).INFORESTUDANTE_PASS, SEGREDO);
    } finally { limpar(pasta); }
});

test('escrita atómica: se o rename falha, o original fica como estava e não sobra temporário', () => {
    const pasta = pastaTemp();
    try {
        const caminho = join(pasta, '.env');
        writeFileSync(caminho, EXEMPLO);
        const sistema = { renameSync: () => { throw Object.assign(new Error(`falhou ${SEGREDO}`), { code: 'EACCES' }); } };
        assert.throws(() => escreverCredenciais({ caminho, utilizador: UTILIZADOR, palavraPasse: SEGREDO, substituir: false, sistema }), err => err.codigo === 'sem-permissao' && !String(err.message).includes(SEGREDO));
        assert.equal(readFileSync(caminho, 'utf8'), EXEMPLO, 'o .env verdadeiro não foi tocado');
        assert.deepEqual(readdirSync(pasta), ['.env'], 'nenhum temporário ficou');
    } finally { limpar(pasta); }
});
